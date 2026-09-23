import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";

import { env } from "@/lib/env";
import { UnauthorizedError } from "@/lib/errors";

export const META_SIGNATURE_HEADER = "x-hub-signature-256";

export function isMetaWebhookConfigured(): boolean {
  return Boolean(env.META_APP_SECRET && env.META_WEBHOOK_VERIFY_TOKEN);
}

/**
 * Verify Meta's X-Hub-Signature-256: `sha256=<hex HMAC-SHA256 of raw body with App Secret>`.
 * Throws UnauthorizedError when secret missing or signature invalid.
 */
export function verifyMetaSignature(
  rawBody: string,
  signatureHeader: string | null,
  options?: { secret?: string },
): void {
  const secret = options?.secret ?? env.META_APP_SECRET;
  if (!secret) {
    throw new UnauthorizedError("Meta webhook is not configured");
  }
  if (!signatureHeader || !signatureHeader.startsWith("sha256=")) {
    throw new UnauthorizedError("Missing Meta webhook signature");
  }

  const provided = signatureHeader.slice("sha256=".length);
  const expected = createHmac("sha256", secret).update(rawBody).digest("hex");

  const a = Buffer.from(provided, "utf8");
  const b = Buffer.from(expected, "utf8");
  if (a.length !== b.length || !timingSafeEqual(a, b)) {
    throw new UnauthorizedError("Invalid Meta webhook signature");
  }
}

/** GET handshake: Meta sends hub.verify_token; compare to configured token. */
export function verifyMetaHandshake(verifyToken: string | null): boolean {
  const expected = env.META_WEBHOOK_VERIFY_TOKEN;
  if (!expected || !verifyToken) return false;
  const a = Buffer.from(verifyToken, "utf8");
  const b = Buffer.from(expected, "utf8");
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}
