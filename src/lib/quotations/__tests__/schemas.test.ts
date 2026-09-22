import { describe, expect, it } from "vitest";
import {
  changeQuoteStatusSchema,
  createQuoteSchema,
  listQuotesQuerySchema,
  updateQuoteSchema,
} from "@/lib/quotations/schemas";

describe("createQuoteSchema", () => {
  const validItems = [
    {
      description: "Corrugated box 300x200x100",
      quantity: 100,
      unitPrice: 1.5,
      discountPercent: 10,
    },
  ];

  it("accepts a minimal valid quotation", () => {
    const parsed = createQuoteSchema.safeParse({
      customerId: "c1",
      items: validItems,
    });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;
    expect(parsed.data.currency).toBe("EUR");
    expect(parsed.data.taxRatePercent).toBe(0);
    expect(parsed.data.items).toHaveLength(1);
  });

  it("requires at least one line item", () => {
    expect(
      createQuoteSchema.safeParse({ customerId: "c1", items: [] }).success,
    ).toBe(false);
  });

  it("requires customer and item description", () => {
    expect(
      createQuoteSchema.safeParse({ items: validItems }).success,
    ).toBe(false);
    expect(
      createQuoteSchema.safeParse({
        customerId: "c1",
        items: [{ description: "", quantity: 1, unitPrice: 1 }],
      }).success,
    ).toBe(false);
  });

  it("rejects negative price, zero quantity, and discount over 100", () => {
    expect(
      createQuoteSchema.safeParse({
        customerId: "c1",
        items: [{ description: "X", quantity: 1, unitPrice: -1 }],
      }).success,
    ).toBe(false);
    expect(
      createQuoteSchema.safeParse({
        customerId: "c1",
        items: [{ description: "X", quantity: 0, unitPrice: 1 }],
      }).success,
    ).toBe(false);
    expect(
      createQuoteSchema.safeParse({
        customerId: "c1",
        items: [{ description: "X", quantity: 1, unitPrice: 1, discountPercent: 150 }],
      }).success,
    ).toBe(false);
  });

  it("rejects tax rate outside 0–100", () => {
    expect(
      createQuoteSchema.safeParse({
        customerId: "c1",
        taxRatePercent: 200,
        items: validItems,
      }).success,
    ).toBe(false);
  });

  it("accepts packaging specification JSON on a line", () => {
    const parsed = createQuoteSchema.safeParse({
      customerId: "c1",
      items: [
        {
          description: "Custom printed bag",
          quantity: 500,
          unitPrice: 0.4,
          specification: { printing: "2-colour flexo", material: "kraft" },
        },
      ],
    });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;
    expect(parsed.data.items[0].specification).toEqual({
      printing: "2-colour flexo",
      material: "kraft",
    });
  });
});

describe("updateQuoteSchema", () => {
  it("is partial without requiring items", () => {
    expect(updateQuoteSchema.safeParse({}).success).toBe(true);
    expect(updateQuoteSchema.safeParse({ notes: "Updated" }).success).toBe(true);
  });

  it("still validates items when provided", () => {
    expect(updateQuoteSchema.safeParse({ items: [] }).success).toBe(false);
  });
});

describe("changeQuoteStatusSchema", () => {
  it("accepts known statuses", () => {
    expect(changeQuoteStatusSchema.safeParse({ status: "sent" }).success).toBe(true);
    expect(changeQuoteStatusSchema.safeParse({ status: "accepted" }).success).toBe(true);
  });

  it("rejects unknown statuses", () => {
    expect(changeQuoteStatusSchema.safeParse({ status: "archived" }).success).toBe(false);
  });

  it("allows optional reason and notes", () => {
    const parsed = changeQuoteStatusSchema.safeParse({
      status: "rejected",
      reason: "Price too high",
    });
    expect(parsed.success).toBe(true);
  });
});

describe("listQuotesQuerySchema", () => {
  it("applies defaults", () => {
    const parsed = listQuotesQuerySchema.safeParse({});
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;
    expect(parsed.data.page).toBe(1);
    expect(parsed.data.limit).toBe(20);
    expect(parsed.data.filter).toBe("open");
    expect(parsed.data.sort).toBe("createdAt");
    expect(parsed.data.order).toBe("desc");
  });

  it("coerces numeric strings and validates ranges", () => {
    const ok = listQuotesQuerySchema.safeParse({ page: "2", limit: "50" });
    expect(ok.success).toBe(true);
    if (ok.success) {
      expect(ok.data.page).toBe(2);
      expect(ok.data.limit).toBe(50);
    }
    expect(listQuotesQuerySchema.safeParse({ page: "0" }).success).toBe(false);
    expect(listQuotesQuerySchema.safeParse({ limit: "500" }).success).toBe(false);
  });

  it("accepts status and filter values", () => {
    expect(listQuotesQuerySchema.safeParse({ status: "draft" }).success).toBe(true);
    expect(listQuotesQuerySchema.safeParse({ filter: "all" }).success).toBe(true);
    expect(listQuotesQuerySchema.safeParse({ filter: "bogus" }).success).toBe(false);
  });
});
