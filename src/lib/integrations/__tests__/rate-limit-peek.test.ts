import { beforeEach, describe, expect, it } from "vitest";
import {
  clearRateLimit,
  peekRateLimit,
  rateLimit,
  resetRateLimits,
} from "@/lib/integrations/rate-limit";

describe("peekRateLimit", () => {
  beforeEach(() => {
    resetRateLimits();
  });

  it("allows when bucket is empty without recording", () => {
    const r = peekRateLimit("k", { limit: 3, windowMs: 60_000 });
    expect(r.allowed).toBe(true);
    expect(r.remaining).toBe(3);
    // did not record — still empty
    expect(peekRateLimit("k", { limit: 3, windowMs: 60_000 }).remaining).toBe(3);
  });

  it("reflects hits recorded by rateLimit without adding more", () => {
    rateLimit("k", { limit: 2, windowMs: 60_000, now: 1000 });
    rateLimit("k", { limit: 2, windowMs: 60_000, now: 2000 });
    const peeked = peekRateLimit("k", { limit: 2, windowMs: 60_000, now: 3000 });
    expect(peeked.allowed).toBe(false);
    expect(peeked.remaining).toBe(0);
    expect(peeked.retryAfterSeconds).toBeGreaterThan(0);
    // peek did not push another timestamp
    expect(peekRateLimit("k", { limit: 2, windowMs: 60_000, now: 3000 }).allowed).toBe(false);
  });

  it("ignores stale hits outside the window", () => {
    rateLimit("k", { limit: 1, windowMs: 1000, now: 0 });
    expect(peekRateLimit("k", { limit: 1, windowMs: 1000, now: 1500 }).allowed).toBe(true);
  });
});

describe("clearRateLimit", () => {
  beforeEach(() => {
    resetRateLimits();
  });

  it("removes a single key only", () => {
    rateLimit("a", { limit: 1, windowMs: 60_000 });
    rateLimit("b", { limit: 1, windowMs: 60_000 });
    clearRateLimit("a");
    expect(peekRateLimit("a", { limit: 1, windowMs: 60_000 }).allowed).toBe(true);
    expect(peekRateLimit("b", { limit: 1, windowMs: 60_000 }).allowed).toBe(false);
  });

  it("is safe on unknown keys", () => {
    expect(() => clearRateLimit("never-seen")).not.toThrow();
  });
});
