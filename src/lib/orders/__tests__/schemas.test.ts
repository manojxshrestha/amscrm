import { describe, expect, it } from "vitest";
import {
  changeOrderStatusSchema,
  convertQuoteSchema,
  createOrderSchema,
  listOrdersQuerySchema,
  updateOrderSchema,
} from "@/lib/orders/schemas";

describe("createOrderSchema", () => {
  const validItems = [
    { description: "Corrugated box", quantity: 100, unitPrice: 1.5 },
  ];

  it("accepts a minimal valid order", () => {
    const parsed = createOrderSchema.safeParse({
      customerId: "c1",
      items: validItems,
    });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;
    expect(parsed.data.currency).toBe("EUR");
    expect(parsed.data.taxRatePercent).toBe(0);
    expect(parsed.data.items).toHaveLength(1);
  });

  it("requires customer and at least one item", () => {
    expect(createOrderSchema.safeParse({ items: validItems }).success).toBe(false);
    expect(createOrderSchema.safeParse({ customerId: "c1", items: [] }).success).toBe(false);
  });

  it("rejects invalid item pricing", () => {
    expect(
      createOrderSchema.safeParse({
        customerId: "c1",
        items: [{ description: "X", quantity: 1, unitPrice: -1 }],
      }).success,
    ).toBe(false);
    expect(
      createOrderSchema.safeParse({
        customerId: "c1",
        items: [{ description: "X", quantity: 0, unitPrice: 1 }],
      }).success,
    ).toBe(false);
    expect(
      createOrderSchema.safeParse({
        customerId: "c1",
        items: [{ description: "X", quantity: 1, unitPrice: 1, discountPercent: 120 }],
      }).success,
    ).toBe(false);
  });

  it("accepts delivery and required date fields", () => {
    const parsed = createOrderSchema.safeParse({
      customerId: "c1",
      deliveryAddressLine1: "1 Industrial St",
      deliveryCity: "Limassol",
      deliveryCountry: "Cyprus",
      requiredDate: "2026-10-01T00:00:00.000Z",
      items: validItems,
    });
    expect(parsed.success).toBe(true);
  });
});

describe("updateOrderSchema", () => {
  it("is partial and does not allow quoteId changes", () => {
    expect(updateOrderSchema.safeParse({}).success).toBe(true);
    expect(updateOrderSchema.safeParse({ notes: "Updated" }).success).toBe(true);
    expect("quoteId" in updateOrderSchema.shape).toBe(false);
  });

  it("validates items when provided", () => {
    expect(updateOrderSchema.safeParse({ items: [] }).success).toBe(false);
  });
});

describe("changeOrderStatusSchema", () => {
  it("accepts known statuses", () => {
    expect(changeOrderStatusSchema.safeParse({ status: "confirmed" }).success).toBe(true);
    expect(changeOrderStatusSchema.safeParse({ status: "on_hold" }).success).toBe(true);
  });

  it("rejects unknown statuses", () => {
    expect(changeOrderStatusSchema.safeParse({ status: "shipped" }).success).toBe(false);
  });

  it("allows optional reason", () => {
    expect(
      changeOrderStatusSchema.safeParse({ status: "cancelled", reason: "Customer request" })
        .success,
    ).toBe(true);
  });
});

describe("convertQuoteSchema", () => {
  it("accepts empty optional body", () => {
    expect(convertQuoteSchema.safeParse({}).success).toBe(true);
  });

  it("accepts delivery overrides", () => {
    const parsed = convertQuoteSchema.safeParse({
      deliveryCity: "Nicosia",
      requiredDate: "2026-11-01T00:00:00.000Z",
    });
    expect(parsed.success).toBe(true);
  });

  it("rejects invalid date", () => {
    expect(convertQuoteSchema.safeParse({ requiredDate: "not-a-date" }).success).toBe(false);
  });
});

describe("listOrdersQuerySchema", () => {
  it("applies defaults", () => {
    const parsed = listOrdersQuerySchema.safeParse({});
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;
    expect(parsed.data.page).toBe(1);
    expect(parsed.data.limit).toBe(20);
    expect(parsed.data.filter).toBe("open");
    expect(parsed.data.sort).toBe("createdAt");
  });

  it("coerces and validates ranges", () => {
    const ok = listOrdersQuerySchema.safeParse({ page: "3", limit: "50" });
    expect(ok.success).toBe(true);
    if (ok.success) {
      expect(ok.data.page).toBe(3);
      expect(ok.data.limit).toBe(50);
    }
    expect(listOrdersQuerySchema.safeParse({ page: "0" }).success).toBe(false);
    expect(listOrdersQuerySchema.safeParse({ limit: "999" }).success).toBe(false);
  });

  it("rejects invalid filter and status", () => {
    expect(listOrdersQuerySchema.safeParse({ filter: "nope" }).success).toBe(false);
    expect(listOrdersQuerySchema.safeParse({ status: "archived" }).success).toBe(false);
  });
});
