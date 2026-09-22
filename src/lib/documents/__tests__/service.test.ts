import { beforeEach, describe, expect, it, vi } from "vitest";

const leadFindFirst = vi.fn();
const customerFindFirst = vi.fn();
const documentFindMany = vi.fn();
const documentFindFirst = vi.fn();
const documentCreate = vi.fn();
const documentUpdate = vi.fn();

vi.mock("@/lib/prisma", () => ({
  prisma: {
    lead: { findFirst: (...a: unknown[]) => leadFindFirst(...a) },
    customer: { findFirst: (...a: unknown[]) => customerFindFirst(...a) },
    product: { findFirst: vi.fn() },
    quote: { findFirst: vi.fn() },
    order: { findFirst: vi.fn() },
    task: { findFirst: vi.fn() },
    ticket: { findFirst: vi.fn() },
    staff: { findFirst: vi.fn() },
    document: {
      findMany: (...a: unknown[]) => documentFindMany(...a),
      findFirst: (...a: unknown[]) => documentFindFirst(...a),
      create: (...a: unknown[]) => documentCreate(...a),
      update: (...a: unknown[]) => documentUpdate(...a),
    },
  },
}));

const storagePut = vi.fn();
const storageGet = vi.fn();
const storageRemove = vi.fn();

vi.mock("@/lib/documents/storage", () => ({
  buildStorageKey: (entityType: string, entityId: string, ext: string) =>
    `${entityType}/${entityId}/uuid.${ext}`,
  getStorageDriver: () => ({
    put: (...a: unknown[]) => storagePut(...a),
    get: (...a: unknown[]) => storageGet(...a),
    remove: (...a: unknown[]) => storageRemove(...a),
  }),
  sha256Hex: () => "deadbeef",
  assertValidStorageKey: vi.fn(),
}));

const auditRecord = vi.fn();
vi.mock("@/lib/audit/service", () => ({
  recordAudit: (...a: unknown[]) => auditRecord(...a),
}));

import {
  deleteDocument,
  getDocumentForDownload,
  listDocuments,
  uploadDocument,
} from "@/lib/documents/service";
import type { Principal } from "@/lib/rbac/check";

const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3]);

const sales: Principal = {
  permissions: [
    "documents.view",
    "documents.create",
    "documents.delete",
    "leads.view",
    "leads.update",
    "customers.view",
  ],
  isActive: true,
};

const readOnly: Principal = {
  permissions: ["documents.view", "leads.view"],
  isActive: true,
};

const employee: Principal = { permissions: ["tasks.view", "documents.view"], isActive: true };
const noDocsView: Principal = { permissions: ["tasks.view"], isActive: true };

const meta = { entityType: "lead" as const, entityId: "lead1", category: null };
const actor = { id: "u1", principal: sales };

beforeEach(() => {
  vi.clearAllMocks();
  leadFindFirst.mockResolvedValue({ id: "lead1" });
  documentFindMany.mockResolvedValue([]);
  documentCreate.mockImplementation(async (args: { data: Record<string, unknown> }) => ({
    id: "doc1",
    ...args.data,
    archivedAt: null,
    deletedAt: null,
    createdAt: new Date(),
    uploadedBy: { id: "u1", name: "U", email: "u@x.com" },
  }));
});

describe("listDocuments", () => {
  it("allows listing when entity view permission held", async () => {
    const items = await listDocuments(
      { entityType: "lead", entityId: "lead1", includeDeleted: false },
      sales,
    );
    expect(items).toEqual([]);
    expect(documentFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ entityType: "lead", entityId: "lead1", deletedAt: null }),
      }),
    );
  });

  it("forbids listing without entity view permission", async () => {
    await expect(
      listDocuments({ entityType: "lead", entityId: "lead1", includeDeleted: false }, employee),
    ).rejects.toThrow(/permission/i);
    expect(documentFindMany).not.toHaveBeenCalled();
  });

  it("forbids listing without documents.view even when entity is visible", async () => {
    await expect(
      listDocuments({ entityType: "task", entityId: "t1", includeDeleted: false }, noDocsView),
    ).rejects.toThrow(/documents\.view/);
    expect(documentFindMany).not.toHaveBeenCalled();
  });

  it("employee can list task documents with tasks.view + documents.view", async () => {
    await expect(
      listDocuments({ entityType: "task", entityId: "t1", includeDeleted: false }, employee),
    ).resolves.toEqual([]);
  });
});

describe("uploadDocument", () => {
  it("stores a valid file and audits the upload", async () => {
    const doc = await uploadDocument(meta, "art.png", PNG, actor);

    expect(doc.id).toBe("doc1");
    expect(storagePut).toHaveBeenCalledWith("lead/lead1/uuid.png", PNG);
    expect(documentCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          entityType: "lead",
          entityId: "lead1",
          mimeType: "image/png",
          uploadedById: "u1",
        }),
      }),
    );
    expect(auditRecord).toHaveBeenCalledWith(
      expect.objectContaining({ action: "document.upload", userId: "u1" }),
    );
  });

  it("requires documents.create and entity update permission", async () => {
    await expect(uploadDocument(meta, "a.png", PNG, { id: "u1", principal: readOnly })).rejects.toThrow(
      /documents\.create/,
    );
    expect(storagePut).not.toHaveBeenCalled();

    const noLeadUpdate: Principal = {
      permissions: ["documents.create", "customers.update", "customers.view"],
      isActive: true,
    };
    await expect(
      uploadDocument(meta, "a.png", PNG, { id: "u1", principal: noLeadUpdate }),
    ).rejects.toThrow(/leads\.update/);
  });

  it("rejects when target entity does not exist", async () => {
    leadFindFirst.mockResolvedValue(null);
    await expect(uploadDocument(meta, "a.png", PNG, actor)).rejects.toThrow(/not found/i);
    expect(storagePut).not.toHaveBeenCalled();
  });

  it("rejects invalid files before touching storage", async () => {
    await expect(uploadDocument(meta, "evil.exe", PNG, actor)).rejects.toThrow(/not allowed/i);
    expect(storagePut).not.toHaveBeenCalled();
    expect(documentCreate).not.toHaveBeenCalled();
  });

  it("cleans up stored bytes when the DB write fails", async () => {
    documentCreate.mockRejectedValueOnce(new Error("db down"));
    await expect(uploadDocument(meta, "a.png", PNG, actor)).rejects.toThrow("db down");
    expect(storageRemove).toHaveBeenCalledWith("lead/lead1/uuid.png");
  });
});

describe("getDocumentForDownload", () => {
  it("returns bytes with metadata for permitted user", async () => {
    documentFindFirst.mockResolvedValue({
      id: "doc1",
      fileName: "a.png",
      mimeType: "image/png",
      sizeBytes: 3,
      storageKey: "lead/lead1/uuid.png",
      entityType: "lead",
      entityId: "lead1",
    });
    storageGet.mockResolvedValue(PNG);

    const file = await getDocumentForDownload("doc1", sales);
    expect(file.mimeType).toBe("image/png");
    expect(file.data).toEqual(PNG);
  });

  it("forbids download without entity view permission", async () => {
    documentFindFirst.mockResolvedValue({
      id: "doc1",
      storageKey: "lead/lead1/uuid.png",
      entityType: "lead",
      entityId: "lead1",
    });
    await expect(getDocumentForDownload("doc1", employee)).rejects.toThrow(/permission/i);
    expect(storageGet).not.toHaveBeenCalled();
  });

  it("404s for missing or soft-deleted documents", async () => {
    documentFindFirst.mockResolvedValue(null);
    await expect(getDocumentForDownload("nope", sales)).rejects.toThrow(/not found/i);
  });
});

describe("deleteDocument", () => {
  it("soft-deletes and audits when permitted", async () => {
    documentFindFirst.mockResolvedValue({
      id: "doc1",
      fileName: "a.png",
      storageKey: "lead/lead1/uuid.png",
      entityType: "lead",
      entityId: "lead1",
    });
    documentUpdate.mockResolvedValue({});

    await deleteDocument("doc1", actor);

    expect(documentUpdate).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: "doc1" },
        data: { deletedAt: expect.any(Date) },
      }),
    );
    expect(auditRecord).toHaveBeenCalledWith(
      expect.objectContaining({ action: "document.delete" }),
    );
    // soft delete only — storage bytes retained
    expect(storageRemove).not.toHaveBeenCalled();
  });

  it("requires documents.delete", async () => {
    documentFindFirst.mockResolvedValue({
      id: "doc1",
      entityType: "lead",
      entityId: "lead1",
      storageKey: "lead/lead1/uuid.png",
    });
    await expect(
      deleteDocument("doc1", { id: "u1", principal: readOnly }),
    ).rejects.toThrow(/documents\.delete/);
    expect(documentUpdate).not.toHaveBeenCalled();
  });
});
