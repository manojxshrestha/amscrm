import { NextRequest, NextResponse } from "next/server";

import { apiFailure, createApiHandler, getRequestId } from "@/lib/api";
import { AppError } from "@/lib/errors";
import { logger } from "@/lib/logger";
import {
  SIGNATURE_HEADER,
  TIMESTAMP_HEADER,
  verifyWebhookSignature,
} from "@/lib/integrations/signature";
import { getClientIp, rateLimit } from "@/lib/integrations/rate-limit";
import { validateEnquiry } from "@/lib/integrations/schemas";
import { processWebsiteEnquiry } from "@/lib/integrations/service";
import { recordAudit } from "@/lib/audit/service";

export const dynamic = "force-dynamic";

const RATE_LIMIT = { limit: 10, windowMs: 60_000 };

export const POST = createApiHandler(async (req: NextRequest) => {
  const requestId = getRequestId(req);
  const ip = getClientIp(req.headers);

  const rl = rateLimit(`enquiry:${ip}`, RATE_LIMIT);
  if (!rl.allowed) {
    return apiFailure(
      "RATE_LIMITED",
      "Too many requests",
      requestId,
      429,
      { retryAfterSeconds: rl.retryAfterSeconds },
    );
  }

  // Raw body must be verified before parsing.
  const rawBody = await req.text();

  let signatureTs: number | undefined;
  try {
    verifyWebhookSignature(
      rawBody,
      req.headers.get(TIMESTAMP_HEADER),
      req.headers.get(SIGNATURE_HEADER),
    );
    const ts = Number.parseInt(req.headers.get(TIMESTAMP_HEADER) ?? "", 10);
    if (Number.isFinite(ts)) signatureTs = ts;
  } catch (error) {
    logger.warn({ requestId, ip, err: error }, "webhook_signature_rejected");
    await recordAudit({
      action: "webhook.rejected",
      ip,
      requestId,
      context: "POST /api/integrations/enquiry",
      after: { reason: error instanceof AppError ? error.code : "unknown" },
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

  const input = validateEnquiry(json);

  const result = await processWebsiteEnquiry(input, {
    rawBody,
    signatureTs,
    ip,
  });

  if (result.ok && result.leadId) {
    await recordAudit({
      action: "webhook.enquiry",
      entityType: "lead",
      entityId: result.leadId,
      ip,
      requestId,
      context: "POST /api/integrations/enquiry",
      after: {
        leadId: result.leadId,
        deduplicated: result.deduplicated,
        duplicate: result.duplicateOfExisting,
      },
    });
  }

  if (!result.ok) {
    // Honeypot: pretend success so bots cannot detect the filter.
    return NextResponse.json(
      { success: true, data: { received: true }, requestId },
      { status: 202, headers: { "x-request-id": requestId } },
    );
  }

  return NextResponse.json(
    {
      success: true,
      data: {
        received: true,
        leadId: result.leadId || null,
        deduplicated: result.deduplicated,
        duplicate: result.duplicateOfExisting,
      },
      requestId,
    },
    {
      status: result.deduplicated || result.duplicateOfExisting ? 200 : 201,
      headers: { "x-request-id": requestId },
    },
  );
});
