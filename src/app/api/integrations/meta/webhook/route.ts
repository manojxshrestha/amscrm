import { NextRequest, NextResponse } from "next/server";

import { apiFailure, createApiHandler, getRequestId } from "@/lib/api";
import { AppError } from "@/lib/errors";
import { logger } from "@/lib/logger";
import { recordAudit } from "@/lib/audit/service";
import { getClientIp, rateLimit } from "@/lib/integrations/rate-limit";
import { parseMetaWebhook } from "@/lib/messages/parse";
import { processInboundBatch } from "@/lib/messages/service";
import {
  META_SIGNATURE_HEADER,
  verifyMetaHandshake,
  verifyMetaSignature,
} from "@/lib/messages/meta-signature";

export const dynamic = "force-dynamic";

const RATE_LIMIT = { limit: 60, windowMs: 60_000 };

/**
 * Meta webhook handshake (Messenger / Instagram / WhatsApp Cloud API).
 * GET: verify subscription. POST: verify signature and ingest messages.
 */
export const GET = createApiHandler(async (req: NextRequest) => {
  const requestId = getRequestId(req);
  const url = new URL(req.url);
  const mode = url.searchParams.get("hub.mode");
  const token = url.searchParams.get("hub.verify_token");
  const challenge = url.searchParams.get("hub.challenge");

  if (mode !== "subscribe" || !verifyMetaHandshake(token)) {
    logger.warn({ requestId }, "meta_webhook_verify_rejected");
    return apiFailure("UNAUTHORIZED", "Verification failed", requestId, 403);
  }

  return new NextResponse(challenge ?? "", {
    status: 200,
    headers: { "content-type": "text/plain", "x-request-id": requestId },
  });
});

export const POST = createApiHandler(async (req: NextRequest) => {
  const requestId = getRequestId(req);
  const ip = getClientIp(req.headers);

  const rl = rateLimit(`meta:${ip}`, RATE_LIMIT);
  if (!rl.allowed) {
    return apiFailure(
      "RATE_LIMITED",
      "Too many requests",
      requestId,
      429,
      { retryAfterSeconds: rl.retryAfterSeconds },
    );
  }

  const rawBody = await req.text();

  try {
    verifyMetaSignature(rawBody, req.headers.get(META_SIGNATURE_HEADER));
  } catch (error) {
    logger.warn({ requestId, ip, err: error }, "meta_webhook_signature_rejected");
    await recordAudit({
      action: "webhook.rejected",
      ip,
      requestId,
      context: "POST /api/integrations/meta/webhook",
      after: { reason: error instanceof AppError ? error.code : "unknown", channel: "meta" },
    });
    if (error instanceof AppError) {
      return apiFailure(error.code, error.message, requestId, error.statusCode);
    }
    throw error;
  }

  let json: unknown;
  try {
    json = JSON.parse(rawBody);
  } catch {
    return apiFailure("VALIDATION_ERROR", "Body must be valid JSON", requestId, 400);
  }

  const parsed = parseMetaWebhook(json);
  if (parsed.length === 0) {
    // Meta sends non-message events (handshake acks, etc.) — accept and ignore.
    return NextResponse.json(
      { success: true, data: { received: true, messages: 0 }, requestId },
      { status: 200, headers: { "x-request-id": requestId } },
    );
  }

  const results = await processInboundBatch(parsed, { ip, requestId });

  return NextResponse.json(
    {
      success: true,
      data: {
        received: true,
        messages: results.length,
        conversationIds: [...new Set(results.map((r) => r.conversationId))],
        deduplicated: results.filter((r) => r.deduplicated).length,
        createdLeads: results.filter((r) => r.createdLead).length,
      },
      requestId,
    },
    { status: 201, headers: { "x-request-id": requestId } },
  );
});
