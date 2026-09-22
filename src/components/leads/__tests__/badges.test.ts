import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  formatLeadDate,
  leadMatchesSearch,
} from "@/components/leads/badges";

describe("leadMatchesSearch", () => {
  const lead = {
    title: "Custom carton boxes",
    contactName: "Maria Ioannou",
    email: "maria@example.com",
    company: "Acme Foods",
    phone: "35799123456",
  };

  it("matches title case-insensitively", () => {
    expect(leadMatchesSearch(lead, "CARTON")).toBe(true);
  });

  it("matches company and email", () => {
    expect(leadMatchesSearch(lead, "acme")).toBe(true);
    expect(leadMatchesSearch(lead, "maria@")).toBe(true);
  });

  it("empty query matches all", () => {
    expect(leadMatchesSearch(lead, "   ")).toBe(true);
  });

  it("no match returns false", () => {
    expect(leadMatchesSearch(lead, "zzzz")).toBe(false);
  });
});

describe("formatLeadDate", () => {
  beforeEach(() => {
    vi.useRealTimers();
  });

  it("formats valid date", () => {
    expect(formatLeadDate("2026-03-15T12:00:00.000Z")).toContain("2026");
  });

  it("returns em dash for null/invalid", () => {
    expect(formatLeadDate(null)).toBe("—");
    expect(formatLeadDate(undefined)).toBe("—");
    expect(formatLeadDate("not-a-date")).toBe("—");
  });
});
