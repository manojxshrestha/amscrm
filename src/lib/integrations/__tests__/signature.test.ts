import { describe, expect, it } from "vitest";
import { UnauthorizedError } from "@/lib/errors";
import {
  SIGNATURE_TOLERANCE_SECONDS,
  signPayload,
  verifyWebhookSignature,
} from "@/lib/integrations/signature";

const SECRET = "test-webhook-secret-0123456789abcdef";
const BODY = JSON.stringify({ name: "Test", message: "Box enquiry" });
const NOW = 1_700_000_000;

function headers(ts = NOW) {
  return {
    timestamp: String(ts),
    signature: signPayload(BODY, ts, SECRET),
  };
}

describe("signPayload", () => {
  it("is deterministic for same inputs", () => {
    expect(signPayload(BODY, NOW, SECRET)).toBe(signPayload(BODY, NOW, SECRET));
  });

  it("changes when body, timestamp or secret changes", () => {
    const base = signPayload(BODY, NOW, SECRET);
    expect(signPayload(BODY + " ", NOW, SECRET)).not.toBe(base);
    expect(signPayload(BODY, NOW + 1, SECRET)).not.toBe(base);
    expect(signPayload(BODY, NOW, SECRET + "x")).not.toBe(base);
  });
});

describe("verifyWebhookSignature", () => {
  it("accepts a valid signature", () => {
    const h = headers();
    expect(() =>
      verifyWebhookSignature(BODY, h.timestamp, h.signature, {
        secret: SECRET,
        nowSeconds: NOW,
      }),
    ).not.toThrow();
  });

  it("accepts v1= prefixed signatures", () => {
    const h = headers();
    expect(() =>
      verifyWebhookSignature(BODY, h.timestamp, `v1=${h.signature}`, {
        secret: SECRET,
        nowSeconds: NOW,
      }),
    ).not.toThrow();
  });

  it("rejects wrong secret", () => {
    const h = headers();
    expect(() =>
      verifyWebhookSignature(BODY, h.timestamp, h.signature, {
        secret: "other-secret-0123456789abcdefgh",
        nowSeconds: NOW,
      }),
    ).toThrow(UnauthorizedError);
  });

  it("rejects tampered body", () => {
    const h = headers();
    expect(() =>
      verifyWebhookSignature(BODY + "tampered", h.timestamp, h.signature, {
        secret: SECRET,
        nowSeconds: NOW,
      }),
    ).toThrow(UnauthorizedError);
  });

  it("rejects stale timestamps (replay window)", () => {
    const h = headers(NOW - SIGNATURE_TOLERANCE_SECONDS - 1);
    expect(() =>
      verifyWebhookSignature(BODY, h.timestamp, h.signature, {
        secret: SECRET,
        nowSeconds: NOW,
      }),
    ).toThrow(/window/i);
  });

  it("rejects future timestamps beyond tolerance", () => {
    const h = headers(NOW + SIGNATURE_TOLERANCE_SECONDS + 1);
    expect(() =>
      verifyWebhookSignature(BODY, h.timestamp, h.signature, {
        secret: SECRET,
        nowSeconds: NOW,
      }),
    ).toThrow(/window/i);
  });

  it("rejects missing headers", () => {
    expect(() =>
      verifyWebhookSignature(BODY, null, null, { secret: SECRET, nowSeconds: NOW }),
    ).toThrow(/headers/i);
    expect(() =>
      verifyWebhookSignature(BODY, String(NOW), null, { secret: SECRET, nowSeconds: NOW }),
    ).toThrow(/headers/i);
  });

  it("rejects non-numeric timestamp", () => {
    const h = headers();
    expect(() =>
      verifyWebhookSignature(BODY, "abc", h.signature, {
        secret: SECRET,
        nowSeconds: NOW,
      }),
    ).toThrow(/timestamp/i);
  });

  it("throws when webhook not configured", () => {
    const h = headers();
    expect(() =>
      verifyWebhookSignature(BODY, h.timestamp, h.signature, {
        secret: undefined,
        nowSeconds: NOW,
      }),
    ).toThrow(/not configured/i);
  });
});
