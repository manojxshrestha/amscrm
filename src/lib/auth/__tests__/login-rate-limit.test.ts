import { beforeEach, describe, expect, it } from "vitest";
import { resetRateLimits } from "@/lib/integrations/rate-limit";
import {
  LOGIN_EMAIL_LIMIT,
  LOGIN_IP_LIMIT,
  checkLoginAllowed,
  clearLoginFailures,
  recordLoginFailure,
} from "@/lib/auth/login-rate-limit";

const IP = "203.0.113.10";
const EMAIL = "user@amsbox.local";

beforeEach(() => {
  resetRateLimits();
});

describe("checkLoginAllowed", () => {
  it("allows when there are no failures", () => {
    expect(checkLoginAllowed(IP, EMAIL)).toEqual({
      allowed: true,
      retryAfterSeconds: 0,
      blockedBy: null,
    });
  });

  it("does not itself record a hit", () => {
    for (let i = 0; i < LOGIN_EMAIL_LIMIT.limit; i++) {
      expect(checkLoginAllowed(IP, EMAIL).allowed).toBe(true);
    }
    expect(checkLoginAllowed(IP, EMAIL).allowed).toBe(true);
  });
});

describe("recordLoginFailure", () => {
  it("blocks the email axis after LOGIN_EMAIL_LIMIT failures", () => {
    for (let i = 0; i < LOGIN_EMAIL_LIMIT.limit - 1; i++) {
      recordLoginFailure(IP, EMAIL);
      expect(checkLoginAllowed(IP, EMAIL).allowed).toBe(true);
    }
    recordLoginFailure(IP, EMAIL);
    const blocked = checkLoginAllowed(IP, EMAIL);
    expect(blocked.allowed).toBe(false);
    expect(blocked.blockedBy).toBe("email");
    expect(blocked.retryAfterSeconds).toBeGreaterThan(0);
  });

  it("blocks the IP axis after LOGIN_IP_LIMIT failures across many emails", () => {
    for (let i = 0; i < LOGIN_IP_LIMIT.limit; i++) {
      recordLoginFailure(IP, `target${i}@amsbox.local`);
    }
    // a fresh email from the same IP is still blocked by the IP axis
    const blocked = checkLoginAllowed(IP, "fresh@amsbox.local");
    expect(blocked.allowed).toBe(false);
    expect(blocked.blockedBy).toBe("ip");
  });

  it("blocks a single email attacked from many IPs after email limit", () => {
    for (let i = 0; i < LOGIN_EMAIL_LIMIT.limit; i++) {
      recordLoginFailure(`198.51.100.${i}`, EMAIL);
    }
    const blocked = checkLoginAllowed("198.51.100.200", EMAIL);
    expect(blocked.allowed).toBe(false);
    expect(blocked.blockedBy).toBe("email");
  });

  it("different IPs and emails do not interfere below limits", () => {
    recordLoginFailure(IP, EMAIL);
    expect(checkLoginAllowed("198.51.100.1", EMAIL).allowed).toBe(true);
    expect(checkLoginAllowed(IP, "other@amsbox.local").allowed).toBe(true);
  });

  it("email keys are case-insensitive", () => {
    for (let i = 0; i < LOGIN_EMAIL_LIMIT.limit; i++) {
      recordLoginFailure(IP, "User@Amsbox.Local");
    }
    expect(checkLoginAllowed(IP, "user@amsbox.local").allowed).toBe(false);
  });
});

describe("clearLoginFailures", () => {
  it("resets both axes after a successful login", () => {
    for (let i = 0; i < LOGIN_EMAIL_LIMIT.limit; i++) {
      recordLoginFailure(IP, EMAIL);
    }
    expect(checkLoginAllowed(IP, EMAIL).allowed).toBe(false);

    clearLoginFailures(IP, EMAIL);
    expect(checkLoginAllowed(IP, EMAIL).allowed).toBe(true);
  });

  it("clearing one pair does not clear another", () => {
    for (let i = 0; i < LOGIN_EMAIL_LIMIT.limit; i++) {
      recordLoginFailure(IP, EMAIL);
      recordLoginFailure(IP, "b@amsbox.local");
    }
    clearLoginFailures(IP, "b@amsbox.local");
    expect(checkLoginAllowed(IP, "b@amsbox.local").allowed).toBe(true);
    expect(checkLoginAllowed(IP, EMAIL).allowed).toBe(false);
  });
});
