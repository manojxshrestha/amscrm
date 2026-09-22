import { describe, expect, it } from "vitest";
import {
  PRODUCT_AVAILABILITY,
  PRODUCT_FILE_KINDS,
  PRODUCT_STATUS_FILTERS,
  PRODUCT_TEXT_MAX,
  PRODUCT_TYPES,
} from "@/lib/products/constants";

describe("product constants", () => {
  it("defines custom and off_the_shelf product types", () => {
    expect(PRODUCT_TYPES.map((t) => t.value)).toEqual(["custom", "off_the_shelf"]);
    for (const t of PRODUCT_TYPES) {
      expect(t.label).toBeTruthy();
    }
  });

  it("defines availability options", () => {
    expect(PRODUCT_AVAILABILITY.map((a) => a.value)).toEqual([
      "in_stock",
      "made_to_order",
      "discontinued",
    ]);
  });

  it("defines file kinds", () => {
    expect(PRODUCT_FILE_KINDS.map((k) => k.value)).toEqual([
      "image",
      "document",
      "artwork",
    ]);
  });

  it("defines status filters", () => {
    expect(PRODUCT_STATUS_FILTERS.map((f) => f.value)).toEqual([
      "active",
      "archived",
      "all",
    ]);
  });

  it("has sensible text length limits", () => {
    expect(PRODUCT_TEXT_MAX.name).toBeGreaterThan(0);
    expect(PRODUCT_TEXT_MAX.sku).toBeGreaterThan(0);
    expect(PRODUCT_TEXT_MAX.notes).toBeGreaterThanOrEqual(PRODUCT_TEXT_MAX.name);
  });
});
