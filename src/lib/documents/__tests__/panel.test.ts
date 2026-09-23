import { beforeEach, describe, expect, it, vi } from "vitest";

const documentFindMany = vi.fn();

vi.mock("@/lib/prisma", () => ({
  prisma: {
    document: {
      findMany: (...a: unknown[]) => documentFindMany(...a),
    },
  },
}));

import { loadDocumentsPanel } from "@/lib/documents/panel";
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

const noDocsView: Principal = {
  permissions: ["leads.view", "leads.update"],
  isActive: true,
};

const row = {
  id: "doc-1",
  fileName: "art.png",
  originalName: "art.png",
  mimeType: "image/png",
  sizeBytes: 100,
  entityType: "lead",
  entityId: "lead-1",
  category: "artwork",
  archivedAt: null,
  deletedAt: null,
  createdAt: new Date("2026-03-15T12:00:00.000Z"),
  uploadedBy: { id: "u1", name: "Maria", email: "maria@example.com" },
};

beforeEach(() => {
  documentFindMany.mockReset();
  documentFindMany.mockResolvedValue([row]);
});

describe("loadDocumentsPanel", () => {
  it("returns serializable documents and flags for full access", async () => {
    const data = await loadDocumentsPanel(fullAccess, "lead", "lead-1");
    expect(data.canView).toBe(true);
    expect(data.canUpload).toBe(true);
    expect(data.canDelete).toBe(true);
    expect(data.documents).toHaveLength(1);
    expect(data.documents[0]).toEqual({
      id: "doc-1",
      fileName: "art.png",
      mimeType: "image/png",
      sizeBytes: 100,
      category: "artwork",
      createdAt: "2026-03-15T12:00:00.000Z",
      uploadedBy: { name: "Maria", email: "maria@example.com" },
    });
    expect(documentFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          entityType: "lead",
          entityId: "lead-1",
          deletedAt: null,
        }),
      }),
    );
  });

  it("lists without upload/delete for read-only", async () => {
    const data = await loadDocumentsPanel(readOnly, "lead", "lead-1");
    expect(data.canView).toBe(true);
    expect(data.canUpload).toBe(false);
    expect(data.canDelete).toBe(false);
    expect(data.documents).toHaveLength(1);
  });

  it("does not query when missing documents.view", async () => {
    const data = await loadDocumentsPanel(noDocsView, "lead", "lead-1");
    expect(data).toEqual({
      documents: [],
      canView: false,
      canUpload: false,
      canDelete: false,
    });
    expect(documentFindMany).not.toHaveBeenCalled();
  });
});
