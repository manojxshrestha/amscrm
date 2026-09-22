import { describe, expect, it } from "vitest";
import {
  listDocumentsQuerySchema,
  uploadDocumentMetaSchema,
} from "@/lib/documents/schemas";
import { isDocumentEntityType } from "@/lib/documents/constants";

describe("listDocumentsQuerySchema", () => {
  it("accepts a valid query", () => {
    const parsed = listDocumentsQuerySchema.parse({
      entityType: "lead",
      entityId: "abc",
    });
    expect(parsed.includeDeleted).toBe(false);
  });

  it("rejects unknown entity types", () => {
    expect(
      listDocumentsQuerySchema.safeParse({ entityType: "invoice", entityId: "x" }).success,
    ).toBe(false);
  });

  it("requires entityId", () => {
    expect(listDocumentsQuerySchema.safeParse({ entityType: "lead" }).success).toBe(false);
    expect(
      listDocumentsQuerySchema.safeParse({ entityType: "lead", entityId: "" }).success,
    ).toBe(false);
  });
});

describe("uploadDocumentMetaSchema", () => {
  it("accepts category when valid", () => {
    const parsed = uploadDocumentMetaSchema.parse({
      entityType: "customer",
      entityId: "c1",
      category: "design",
    });
    expect(parsed.category).toBe("design");
  });

  it("rejects unknown category", () => {
    expect(
      uploadDocumentMetaSchema.safeParse({
        entityType: "customer",
        entityId: "c1",
        category: "malware",
      }).success,
    ).toBe(false);
  });
});

describe("isDocumentEntityType", () => {
  it("narrows correctly", () => {
    expect(isDocumentEntityType("quotation")).toBe(true);
    expect(isDocumentEntityType("nope")).toBe(false);
  });
});
