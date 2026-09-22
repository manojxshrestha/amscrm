import "server-only";
import {
  clearRateLimit,
  peekRateLimit,
  rateLimit,
} from "@/lib/integrations/rate-limit";

/**
 * Login brute-force throttling (AGENTS §28 — credential attacks).
 *
 * Two axes:
 * - per IP:   stops one host spraying many accounts
 * - per email: stops many hosts targeting one account
 *
 * Only failed attempts count. A successful login clears both buckets.
 * Assumption: single-instance deployment (in-memory store); swap for Redis if scaled.
 */

export const LOGIN_IP_LIMIT = { limit: 20, windowMs: 15 * 60_000 } as const;
export const LOGIN_EMAIL_LIMIT = { limit: 10, windowMs: 15 * 60_000 } as const;

function ipKey(ip: string): string {
  return `login:ip:${ip}`;
}

function emailKey(email: string): string {
  return `login:email:${email.toLowerCase()}`;
}

export type LoginCheck = {
  allowed: boolean;
  retryAfterSeconds: number;
  /** which axis blocked — for audit context only */
  blockedBy: "ip" | "email" | null;
};

/** Peek both axes without recording a hit. */
export function checkLoginAllowed(ip: string, email: string): LoginCheck {
  const byIp = peekRateLimit(ipKey(ip), LOGIN_IP_LIMIT);
  if (!byIp.allowed) {
    return { allowed: false, retryAfterSeconds: byIp.retryAfterSeconds, blockedBy: "ip" };
  }
  const byEmail = peekRateLimit(emailKey(email), LOGIN_EMAIL_LIMIT);
  if (!byEmail.allowed) {
    return { allowed: false, retryAfterSeconds: byEmail.retryAfterSeconds, blockedBy: "email" };
  }
  return { allowed: true, retryAfterSeconds: 0, blockedBy: null };
}

/** Record a failed login attempt against both axes. */
export function recordLoginFailure(ip: string, email: string): void {
  rateLimit(ipKey(ip), LOGIN_IP_LIMIT);
  rateLimit(emailKey(email), LOGIN_EMAIL_LIMIT);
}

/** Successful login — clear both buckets so the user is not punished for earlier typos. */
export function clearLoginFailures(ip: string, email: string): void {
  clearRateLimit(ipKey(ip));
  clearRateLimit(emailKey(email));
}
