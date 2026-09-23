import { describe, expect, it } from "vitest";

import {
  DOCUMENT_ACCEPT,
  DOCUMENT_CATEGORY_OPTIONS,
  documentCategoryLabel,
  formatDocumentDate,
  formatFileSize,
  getDocumentUiFlags,
} from "@/lib/documents/ui";
import type { Principal } from "@/lib/rbac/check";

const fullAccess: Principal = {
  permissions: [
    "documents.view",
    "documents.create",
    "documents.delete",
    "leads.view",
    "leads.update",
  ],
  isActive: true,
};

const readOnly: Principal = {
  permissions: ["documents.view", "leads.view"],
  isActive: true,
};

const noDocs: Principal = {
  permissions: ["leads.view", "leads.update"],
  isActive: true,
};

const inactive: Principal = {
  permissions: [
    "documents.view",
    "documents.create",
    "documents.delete",
    "leads.view",
    "leads.update",
  ],
  isActive: false,
};

describe("getDocumentUiFlags", () => {
  it("allows view/upload/delete when all permissions present", () => {
    const flags = getDocumentUiFlags(fullAccess, "lead");
    expect(flags).toEqual({ canView: true, canUpload: true, canDelete: true });
  });

  it("view only when missing create/delete", () => {
    const flags = getDocumentUiFlags(readOnly, "lead");
    expect(flags).toEqual({ canView: true, canUpload: false, canDelete: false });
  });

  it("denies all without documents.view", () => {
    const flags = getDocumentUiFlags(noDocs, "lead");
    expect(flags).toEqual({ canView: false, canUpload: false, canDelete: false });
  });

  it("denies all for inactive principal", () => {
    const flags = getDocumentUiFlags(inactive, "lead");
    expect(flags).toEqual({ canView: false, canUpload: false, canDelete: false });
  });

  it("requires entity-specific update permission for write", () => {
    const principal: Principal = {
      permissions: [
        "documents.view",
        "documents.create",
        "documents.delete",
        "leads.view",
        // no leads.update
      ],
      isActive: true,
    };
    expect(getDocumentUiFlags(principal, "lead")).toEqual({
      canView: true,
      canUpload: false,
      canDelete: false,
    });
  });

  it("scopes flags per entity type", () => {
    const principal: Principal = {
      permissions: [
        "documents.view",
        "documents.create",
        "documents.delete",
        "customers.view",
        "customers.update",
      ],
      isActive: true,
    };
    expect(getDocumentUiFlags(principal, "customer").canUpload).toBe(true);
    expect(getDocumentUiFlags(principal, "lead").canView).toBe(false);
  });
});

describe("formatFileSize", () => {
  it("formats bytes, KB and MB", () => {
    expect(formatFileSize(0)).toBe("0 B");
    expect(formatFileSize(512)).toBe("512 B");
    expect(formatFileSize(2048)).toBe("2.0 KB");
    expect(formatFileSize(5 * 1024 * 1024)).toBe("5.0 MB");
  });

  it("returns em dash for invalid input", () => {
    expect(formatFileSize(-1)).toBe("—");
    expect(formatFileSize(Number.NaN)).toBe("—");
  });
});

describe("documentCategoryLabel", () => {
  it("maps known categories", () => {
    expect(documentCategoryLabel("design")).toBe("Design");
    expect(documentCategoryLabel("artwork")).toBe("Artwork");
    expect(documentCategoryLabel("contract")).toBe("Contract");
  });

  it("passes through unknown and null", () => {
    expect(documentCategoryLabel("custom_kind")).toBe("custom_kind");
    expect(documentCategoryLabel(null)).toBeNull();
  });
});

describe("formatDocumentDate", () => {
  it("formats valid ISO date", () => {
    expect(formatDocumentDate("2026-03-15T12:00:00.000Z")).toContain("2026");
    expect(formatDocumentDate(new Date("2026-03-15T12:00:00.000Z"))).toContain("2026");
  });

  it("returns em dash for invalid", () => {
    expect(formatDocumentDate("not-a-date")).toBe("—");
  });
});

describe("document constants for the panel", () => {
  it("accept list includes common packaging file types", () => {
    expect(DOCUMENT_ACCEPT).toContain(".pdf");
    expect(DOCUMENT_ACCEPT).toContain(".png");
    expect(DOCUMENT_ACCEPT).toContain(".docx");
  });

  it("category options cover all documented categories", () => {
    expect(DOCUMENT_CATEGORY_OPTIONS.map((o) => o.value)).toEqual([
      "design",
      "artwork",
      "contract",
      "invoice",
      "reference",
      "other",
    ]);
  });
});
