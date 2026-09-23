import { describe, expect, it } from "vitest";
import {
  formatCompactCurrency,
  formatCurrency,
  formatDate,
  formatDateTime,
  formatNumber,
} from "../format";

describe("formatNumber", () => {
  it("groups thousands", () => {
    expect(formatNumber(2382)).toMatch(/2[.,\s]?382/);
  });
});

describe("formatCurrency", () => {
  it("formats EUR for Cyprus locale", () => {
    const out = formatCurrency(1234.5);
    expect(out).toContain("1");
    expect(out).toContain("234");
    expect(out).toMatch(/€/);
  });
});

describe("formatCompactCurrency", () => {
  it("compacts large amounts", () => {
    const out = formatCompactCurrency(1_500_000);
    expect(out.toLowerCase()).toContain("m");
  });
});

describe("formatDate", () => {
  it("formats a fixed date", () => {
    const out = formatDate(new Date(Date.UTC(2026, 0, 15)));
    expect(out).toContain("2026");
    expect(out).toMatch(/15/);
  });

  it("accepts ISO strings", () => {
    expect(formatDate("2026-03-01T12:00:00Z")).toContain("2026");
  });
});

describe("formatDateTime", () => {
  it("includes date and time separator", () => {
    const out = formatDateTime(new Date(Date.UTC(2026, 5, 1, 10, 30)));
    expect(out).toContain("2026");
    expect(out).toContain("·");
  });
});
