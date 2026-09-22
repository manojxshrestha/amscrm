import { describe, expect, it } from "vitest";
import { globalSearchQuerySchema, isSearchType } from "@/lib/search/schemas";

describe("globalSearchQuerySchema", () => {
  it("accepts a valid query with defaults", () => {
    const parsed = globalSearchQuerySchema.parse({ q: "box" });
    expect(parsed.q).toBe("box");
    expect(parsed.limit).toBe(5);
    expect(parsed.types).toBeUndefined();
  });

  it("coerces limit from string and enforces bounds", () => {
    expect(globalSearchQuerySchema.parse({ q: "xy", limit: "3" }).limit).toBe(3);
    expect(() => globalSearchQuerySchema.parse({ q: "xy", limit: "0" })).toThrow();
    expect(() => globalSearchQuerySchema.parse({ q: "xy", limit: "21" })).toThrow();
  });

  it("rejects queries shorter than 2 characters", () => {
    expect(() => globalSearchQuerySchema.parse({ q: "a" })).toThrow();
    expect(() => globalSearchQuerySchema.parse({ q: "" })).toThrow();
    expect(() => globalSearchQuerySchema.parse({})).toThrow();
  });

  it("trims the query and rejects overly long input", () => {
    expect(globalSearchQuerySchema.parse({ q: "  box  " }).q).toBe("box");
    expect(() => globalSearchQuerySchema.parse({ q: "x".repeat(101) })).toThrow();
  });
});

describe("isSearchType", () => {
  it("accepts known types only", () => {
    expect(isSearchType("lead")).toBe(true);
    expect(isSearchType("quotation")).toBe(true);
    expect(isSearchType("nope")).toBe(false);
  });
});
