import { beforeEach, describe, expect, it } from "vitest";
import { getClientIp, rateLimit, resetRateLimits } from "@/lib/integrations/rate-limit";

describe("rateLimit", () => {
  beforeEach(() => {
    resetRateLimits();
  });

  it("allows up to the limit within the window", () => {
    const now = 1_000_000;
    for (let i = 0; i < 5; i++) {
      const r = rateLimit("ip1", { limit: 5, windowMs: 60_000, now: now + i });
      expect(r.allowed).toBe(true);
    }
    const blocked = rateLimit("ip1", { limit: 5, windowMs: 60_000, now: now + 6 });
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSeconds).toBeGreaterThan(0);
  });

  it("resets after the window slides past old hits", () => {
    const now = 1_000_000;
    rateLimit("ip2", { limit: 1, windowMs: 1_000, now });
    const blocked = rateLimit("ip2", { limit: 1, windowMs: 1_000, now: now + 500 });
    expect(blocked.allowed).toBe(false);
    const allowed = rateLimit("ip2", { limit: 1, windowMs: 1_000, now: now + 1_500 });
    expect(allowed.allowed).toBe(true);
  });

  it("tracks keys independently", () => {
    const now = 1_000_000;
    rateLimit("a", { limit: 1, windowMs: 60_000, now });
    expect(rateLimit("a", { limit: 1, windowMs: 60_000, now }).allowed).toBe(false);
    expect(rateLimit("b", { limit: 1, windowMs: 60_000, now }).allowed).toBe(true);
  });
});

describe("getClientIp", () => {
  it("prefers first x-forwarded-for hop", () => {
    const headers = new Headers({ "x-forwarded-for": "1.2.3.4, 10.0.0.1" });
    expect(getClientIp(headers)).toBe("1.2.3.4");
  });

  it("falls back to x-real-ip then default", () => {
    expect(getClientIp(new Headers({ "x-real-ip": "5.6.7.8" }))).toBe("5.6.7.8");
    expect(getClientIp(new Headers())).toBe("unknown");
  });
});
