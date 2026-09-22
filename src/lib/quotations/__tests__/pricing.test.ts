import { describe, expect, it } from "vitest";
import { computeLineTotal, computeQuoteTotals } from "@/lib/quotations/service";

describe("computeLineTotal", () => {
  it("computes qty × unit price", () => {
    expect(computeLineTotal(10, 2.5)).toBe(25);
    expect(computeLineTotal(100, 1.5)).toBe(150);
  });

  it("applies percentage discount", () => {
    expect(computeLineTotal(10, 10, 10)).toBe(90);
    expect(computeLineTotal(1, 100, 25)).toBe(75);
    expect(computeLineTotal(4, 2.5, 50)).toBe(5);
  });

  it("rounds to 2 decimal places", () => {
    expect(computeLineTotal(3, 1.01)).toBe(3.03);
    expect(computeLineTotal(7, 0.1)).toBe(0.7);
    expect(computeLineTotal(1, 19.999)).toBe(20);
    expect(computeLineTotal(1, 0.005)).toBe(0.01);
  });

  it("handles zero discount as gross", () => {
    expect(computeLineTotal(5, 3.33, 0)).toBe(16.65);
  });
});

describe("computeQuoteTotals", () => {
  it("sums lines, discount, tax, and total", () => {
    const totals = computeQuoteTotals(
      [
        { quantity: 10, unitPrice: 2, discountPercent: 0 },
        { quantity: 5, unitPrice: 4, discountPercent: 10 },
      ],
      19,
    );
    // line1 = 20, line2 = 20 - 10% = 18 → net 38, gross 40, discount 2
    expect(totals.subtotal).toBe(38);
    expect(totals.discountTotal).toBe(2);
    expect(totals.taxTotal).toBe(7.22); // 38 * 0.19
    expect(totals.total).toBe(45.22);
  });

  it("handles zero tax", () => {
    const totals = computeQuoteTotals([{ quantity: 1, unitPrice: 100 }], 0);
    expect(totals.subtotal).toBe(100);
    expect(totals.taxTotal).toBe(0);
    expect(totals.total).toBe(100);
  });

  it("handles empty items", () => {
    const totals = computeQuoteTotals([], 20);
    expect(totals.subtotal).toBe(0);
    expect(totals.discountTotal).toBe(0);
    expect(totals.taxTotal).toBe(0);
    expect(totals.total).toBe(0);
  });

  it("rounds currency values to 2dp", () => {
    const totals = computeQuoteTotals(
      [{ quantity: 3, unitPrice: 1.1, discountPercent: 7 }],
      19,
    );
    expect(Math.round(totals.subtotal * 100) / 100).toBe(totals.subtotal);
    expect(Math.round(totals.taxTotal * 100) / 100).toBe(totals.taxTotal);
    expect(Math.round(totals.total * 100) / 100).toBe(totals.total);
    // Explicit values: line = 3 * 1.1 * 0.93 = 3.069 → 3.07; tax 19% = 0.5833 → 0.58; total 3.65
    expect(totals.subtotal).toBe(3.07);
    expect(totals.taxTotal).toBe(0.58);
    expect(totals.total).toBe(3.65);
  });
});
