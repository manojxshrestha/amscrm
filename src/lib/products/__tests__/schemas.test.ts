import { describe, expect, it } from "vitest";
import {
  createCategorySchema,
  createProductFileSchema,
  createProductSchema,
  createSpecSchema,
  productListQuerySchema,
  updateProductSchema,
} from "@/lib/products/schemas";

describe("createProductSchema", () => {
  it("accepts a minimal valid product", () => {
    const parsed = createProductSchema.safeParse({
      sku: "BOX-001",
      name: "Corrugated shipping box",
    });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;
    expect(parsed.data.productType).toBe("off_the_shelf");
    expect(parsed.data.availability).toBe("made_to_order");
    expect(parsed.data.currency).toBe("EUR");
    expect(parsed.data.isActive).toBe(true);
  });

  it("rejects empty sku and name", () => {
    expect(createProductSchema.safeParse({ sku: "", name: "" }).success).toBe(false);
    expect(createProductSchema.safeParse({ sku: "A", name: "" }).success).toBe(false);
    expect(createProductSchema.safeParse({ sku: "", name: "B" }).success).toBe(false);
  });

  it("rejects unknown product type", () => {
    const result = createProductSchema.safeParse({
      sku: "A1",
      name: "Test",
      productType: "digital",
    });
    expect(result.success).toBe(false);
  });

  it("rejects unknown availability", () => {
    const result = createProductSchema.safeParse({
      sku: "A1",
      name: "Test",
      availability: "sometimes",
    });
    expect(result.success).toBe(false);
  });

  it("rejects negative price and dimensions", () => {
    expect(
      createProductSchema.safeParse({
        sku: "A1",
        name: "Test",
        priceEur: -1,
      }).success,
    ).toBe(false);
    expect(
      createProductSchema.safeParse({
        sku: "A1",
        name: "Test",
        lengthMm: -10,
      }).success,
    ).toBe(false);
  });

  it("rejects invalid currency length", () => {
    expect(
      createProductSchema.safeParse({
        sku: "A1",
        name: "Test",
        currency: "EURO",
      }).success,
    ).toBe(false);
  });

  it("accepts custom packaging fields", () => {
    const parsed = createProductSchema.safeParse({
      sku: "CUS-001",
      name: "Custom gift box",
      productType: "custom",
      material: "Kraft",
      lengthMm: 300,
      widthMm: 200,
      heightMm: 100,
      priceEur: 1.25,
      minOrderQty: 100,
      customAttributes: { printing: "4-colour offset", finishing: "matte lamination" },
      notes: "Internal only",
    });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;
    expect(parsed.data.productType).toBe("custom");
    expect(parsed.data.customAttributes).toEqual({
      printing: "4-colour offset",
      finishing: "matte lamination",
    });
  });

  it("coerces empty optional strings to undefined", () => {
    const parsed = createProductSchema.safeParse({
      sku: "A1",
      name: "Test",
      description: "",
      material: "",
      notes: "",
    });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;
    expect(parsed.data.description).toBeUndefined();
    expect(parsed.data.material).toBeUndefined();
    expect(parsed.data.notes).toBeUndefined();
  });
});

describe("updateProductSchema", () => {
  it("is partial — all fields optional", () => {
    expect(updateProductSchema.safeParse({}).success).toBe(true);
    expect(updateProductSchema.safeParse({ name: "New name" }).success).toBe(true);
    expect(updateProductSchema.safeParse({ priceEur: 2.5 }).success).toBe(true);
  });

  it("still validates provided fields", () => {
    expect(updateProductSchema.safeParse({ priceEur: -1 }).success).toBe(false);
    expect(updateProductSchema.safeParse({ productType: "nope" }).success).toBe(false);
  });
});

describe("productListQuerySchema", () => {
  it("applies defaults", () => {
    const parsed = productListQuerySchema.safeParse({});
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;
    expect(parsed.data.page).toBe(1);
    expect(parsed.data.pageSize).toBe(20);
    expect(parsed.data.status).toBe("active");
    expect(parsed.data.sort).toBe("createdAt");
    expect(parsed.data.dir).toBe("desc");
  });

  it("coerces numeric strings", () => {
    const parsed = productListQuerySchema.safeParse({ page: "3", pageSize: "50" });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;
    expect(parsed.data.page).toBe(3);
    expect(parsed.data.pageSize).toBe(50);
  });

  it("rejects out-of-range page and oversized pageSize", () => {
    expect(productListQuerySchema.safeParse({ page: "0" }).success).toBe(false);
    expect(productListQuerySchema.safeParse({ pageSize: "500" }).success).toBe(false);
  });

  it("rejects unknown status and sort", () => {
    expect(productListQuerySchema.safeParse({ status: "deleted" }).success).toBe(false);
    expect(productListQuerySchema.safeParse({ sort: "whatever" }).success).toBe(false);
  });
});

describe("createCategorySchema", () => {
  it("accepts a valid category with kebab slug", () => {
    const parsed = createCategorySchema.safeParse({
      name: "Corrugated Boxes",
      slug: "corrugated-boxes",
    });
    expect(parsed.success).toBe(true);
  });

  it("rejects invalid slug formats", () => {
    expect(
      createCategorySchema.safeParse({ name: "X", slug: "Corrugated Boxes" }).success,
    ).toBe(false);
    expect(createCategorySchema.safeParse({ name: "X", slug: "-bad-" }).success).toBe(
      false,
    );
  });

  it("rejects empty name", () => {
    expect(createCategorySchema.safeParse({ name: "", slug: "ok" }).success).toBe(false);
  });
});

describe("createSpecSchema", () => {
  it("accepts a valid specification", () => {
    const parsed = createSpecSchema.safeParse({
      key: "printing",
      label: "Printing",
      value: "4-colour offset",
      group: "Print",
    });
    expect(parsed.success).toBe(true);
  });

  it("rejects keys with spaces or special chars", () => {
    expect(
      createSpecSchema.safeParse({ key: "print style", label: "Print" }).success,
    ).toBe(false);
    expect(createSpecSchema.safeParse({ key: "print@style", label: "Print" }).success).toBe(
      false,
    );
  });

  it("requires label", () => {
    expect(createSpecSchema.safeParse({ key: "printing", label: "" }).success).toBe(false);
  });
});

describe("createProductFileSchema", () => {
  it("defaults kind to image", () => {
    const parsed = createProductFileSchema.safeParse({ fileName: "front.png" });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;
    expect(parsed.data.kind).toBe("image");
  });

  it("rejects unknown kind", () => {
    expect(
      createProductFileSchema.safeParse({ fileName: "a.png", kind: "video" }).success,
    ).toBe(false);
  });

  it("requires fileName", () => {
    expect(createProductFileSchema.safeParse({ fileName: "" }).success).toBe(false);
  });

  it("rejects negative size", () => {
    expect(
      createProductFileSchema.safeParse({ fileName: "a.png", sizeBytes: -1 }).success,
    ).toBe(false);
  });
});
