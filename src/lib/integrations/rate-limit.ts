/**
 * In-memory sliding-window rate limiter for the public website webhook.
 *
 * Assumption: single-instance deployment (Docker Compose, no Redis yet).
 * If the app is scaled horizontally, replace this with a shared store (Redis).
 */

type Bucket = { timestamps: number[] };

const buckets = new Map<string, Bucket>();

/** Evict stale buckets periodically so the map does not grow unbounded. */
let lastSweep = 0;
function sweep(now: number, windowMs: number): void {
  if (now - lastSweep < 60_000) return;
  lastSweep = now;
  for (const [key, bucket] of buckets) {
    bucket.timestamps = bucket.timestamps.filter((t) => now - t < windowMs);
    if (bucket.timestamps.length === 0) buckets.delete(key);
  }
}

export type RateLimitResult = { allowed: boolean; remaining: number; retryAfterSeconds: number };

/**
 * Record a hit for `key`. Returns allowed=false with retryAfterSeconds when
 * the caller exceeded `limit` hits within `windowMs`.
 */
export function rateLimit(
  key: string,
  options: { limit: number; windowMs: number; now?: number },
): RateLimitResult {
  const now = options.now ?? Date.now();
  sweep(now, options.windowMs);

  let bucket = buckets.get(key);
  if (!bucket) {
    bucket = { timestamps: [] };
    buckets.set(key, bucket);
  }

  bucket.timestamps = bucket.timestamps.filter((t) => now - t < options.windowMs);

  if (bucket.timestamps.length >= options.limit) {
    const oldest = bucket.timestamps[0];
    const retryAfterMs = options.windowMs - (now - oldest);
    return {
      allowed: false,
      remaining: 0,
      retryAfterSeconds: Math.max(1, Math.ceil(retryAfterMs / 1000)),
    };
  }

  bucket.timestamps.push(now);
  return {
    allowed: true,
    remaining: options.limit - bucket.timestamps.length,
    retryAfterSeconds: 0,
  };
}

/** Test helper: clear all buckets. */
export function resetRateLimits(): void {
  buckets.clear();
  lastSweep = 0;
}

/** Check a key without recording a hit. */
export function peekRateLimit(
  key: string,
  options: { limit: number; windowMs: number; now?: number },
): RateLimitResult {
  const now = options.now ?? Date.now();
  const bucket = buckets.get(key);
  if (!bucket) {
    return { allowed: true, remaining: options.limit, retryAfterSeconds: 0 };
  }
  const active = bucket.timestamps.filter((t) => now - t < options.windowMs);
  if (active.length >= options.limit) {
    const oldest = active[0];
    const retryAfterMs = options.windowMs - (now - oldest);
    return {
      allowed: false,
      remaining: 0,
      retryAfterSeconds: Math.max(1, Math.ceil(retryAfterMs / 1000)),
    };
  }
  return {
    allowed: true,
    remaining: options.limit - active.length,
    retryAfterSeconds: 0,
  };
}

/** Clear a single key (e.g. after a successful login). */
export function clearRateLimit(key: string): void {
  buckets.delete(key);
}

export function getClientIp(headers: Headers, fallback = "unknown"): string {
  const fwd = headers.get("x-forwarded-for");
  if (fwd) {
    const first = fwd.split(",")[0]?.trim();
    if (first) return first;
  }
  return headers.get("x-real-ip") ?? fallback;
}
