import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";

import { env } from "@/lib/env";
import { UnauthorizedError } from "@/lib/errors";

/** Reject payloads whose signature timestamp is older/newer than this (replay window). */
export const SIGNATURE_TOLERANCE_SECONDS = 300;

export const SIGNATURE_HEADER = "x-enquiry-signature";
export const TIMESTAMP_HEADER = "x-enquiry-timestamp";

export function isWebhookConfigured(): boolean {
  return Boolean(env.WEBSITE_WEBHOOK_SECRET);
}

function hmac(secret: string, payload: string): string {
  return createHmac("sha256", secret).update(payload).digest("hex");
}

/**
 * Build the signed payload string: `${timestamp}.${rawBody}`.
 * Website sends headers: x-enquiry-timestamp (unix seconds) and
 * x-enquiry-signature (hex HMAC-SHA256 of `${timestamp}.${body}`).
 */
export function signPayload(rawBody: string, timestampSeconds: number, secret: string): string {
  return hmac(secret, `${timestampSeconds}.${rawBody}`);
}

function safeEqualHex(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length !== bufB.length) return false;
  return timingSafeEqual(bufA, bufB);
}

/**
 * Verify website webhook signature + timestamp.
 * Throws UnauthorizedError on missing secret, bad signature or stale timestamp.
 */
export function verifyWebhookSignature(
  rawBody: string,
  timestampHeader: string | null,
  signatureHeader: string | null,
  options?: { secret?: string; nowSeconds?: number; toleranceSeconds?: number },
): void {
  const secret = options?.secret ?? env.WEBSITE_WEBHOOK_SECRET;
  if (!secret) {
    throw new UnauthorizedError("Webhook is not configured");
  }
  if (!timestampHeader || !signatureHeader) {
    throw new UnauthorizedError("Missing webhook signature headers");
  }

  const timestamp = Number.parseInt(timestampHeader, 10);
  if (!Number.isFinite(timestamp) || timestamp <= 0) {
    throw new UnauthorizedError("Invalid signature timestamp");
  }

  const now = options?.nowSeconds ?? Math.floor(Date.now() / 1000);
  const tolerance = options?.toleranceSeconds ?? SIGNATURE_TOLERANCE_SECONDS;
  if (Math.abs(now - timestamp) > tolerance) {
    throw new UnauthorizedError("Webhook timestamp outside allowed window");
  }

  const expected = signPayload(rawBody, timestamp, secret);
  // Website may send bare hex or `v1=<hex>`.
  const provided = signatureHeader.startsWith("v1=") ? signatureHeader.slice(3) : signatureHeader;
  if (!safeEqualHex(expected, provided)) {
    throw new UnauthorizedError("Invalid webhook signature");
  }
}
