import { describe, expect, it } from "vitest";

import { normalizePhone, phoneCandidates, phoneWhereOr } from "@/lib/messages/phone";

describe("normalizePhone", () => {
  it("strips non-digits and 00 prefix", () => {
    expect(normalizePhone("+357 99 123 456")).toBe("35799123456");
    expect(normalizePhone("0035799123456")).toBe("35799123456");
    expect(normalizePhone("099123456")).toBe("099123456");
  });

  it("rejects short or empty values", () => {
    expect(normalizePhone("")).toBeNull();
    expect(normalizePhone(null)).toBeNull();
    expect(normalizePhone("12345")).toBeNull();
  });
});

describe("phoneCandidates", () => {
  it("generates Cyprus variants", () => {
    const forms = phoneCandidates("+35799123456");
    expect(forms).toContain("35799123456");
    expect(forms).toContain("99123456");
    expect(forms).toContain("099123456");
  });

  it("handles local 0 numbers", () => {
    const forms = phoneCandidates("099123456");
    expect(forms).toContain("099123456");
    expect(forms).toContain("35799123456");
    expect(forms).toContain("99123456");
  });

  it("returns empty for invalid", () => {
    expect(phoneCandidates("abc")).toEqual([]);
  });
});

describe("phoneWhereOr", () => {
  it("builds OR endsWith clauses", () => {
    const where = phoneWhereOr("099123456");
    expect(where).not.toBeNull();
    expect(where!.OR.length).toBeGreaterThan(0);
    expect(where!.OR[0]).toHaveProperty("phone");
  });

  it("returns null when no candidates", () => {
    expect(phoneWhereOr(null)).toBeNull();
  });
});
