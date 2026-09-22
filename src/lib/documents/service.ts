import "server-only";
import { prisma } from "@/lib/prisma";
import { hasPermission, type Principal } from "@/lib/rbac/check";
import { ForbiddenError, NotFoundError } from "@/lib/errors";
import { recordAudit } from "@/lib/audit/service";
import {
  ENTITY_UPDATE_PERMISSION,
  ENTITY_VIEW_PERMISSION,
  type DocumentEntityType,
} from "@/lib/documents/constants";
import type { ListDocumentsQuery, UploadDocumentMeta } from "@/lib/documents/schemas";
import { validateUpload } from "@/lib/documents/file-validation";
import { buildStorageKey, getStorageDriver, sha256Hex } from "@/lib/documents/storage";

const uploaderSelect = { id: true, name: true, email: true } as const;

const documentSelect = {
  id: true,
  fileName: true,
  originalName: true,
  mimeType: true,
  sizeBytes: true,
  entityType: true,
  entityId: true,
  category: true,
  archivedAt: true,
  deletedAt: true,
  createdAt: true,
  uploadedBy: { select: uploaderSelect },
} as const;

export type DocumentItem = {
  id: string;
  fileName: string;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  entityType: string;
  entityId: string;
  category: string | null;
  archivedAt: Date | null;
  deletedAt: Date | null;
  createdAt: Date;
  uploadedBy: { id: string; name: string | null; email: string } | null;
};

export type DocumentActor = { id: string; principal: Principal };

function assertCanView(principal: Principal, entityType: DocumentEntityType): void {
  if (!hasPermission(principal, "documents.view")) {
    throw new ForbiddenError("Missing permission: documents.view");
  }
  if (!hasPermission(principal, ENTITY_VIEW_PERMISSION[entityType])) {
    throw new ForbiddenError(`Missing permission: ${ENTITY_VIEW_PERMISSION[entityType]}`);
  }
}

function assertCanWrite(principal: Principal, entityType: DocumentEntityType): void {
  if (!hasPermission(principal, "documents.create")) {
    throw new ForbiddenError("Missing permission: documents.create");
  }
  if (!hasPermission(principal, ENTITY_UPDATE_PERMISSION[entityType])) {
    throw new ForbiddenError(`Missing permission: ${ENTITY_UPDATE_PERMISSION[entityType]}`);
  }
}

async function entityExists(entityType: DocumentEntityType, entityId: string): Promise<boolean> {
  switch (entityType) {
    case "lead":
      return !!(await prisma.lead.findFirst({ where: { id: entityId, deletedAt: null }, select: { id: true } }));
    case "customer":
      return !!(await prisma.customer.findFirst({ where: { id: entityId, deletedAt: null }, select: { id: true } }));
    case "product":
      return !!(await prisma.product.findFirst({ where: { id: entityId, deletedAt: null }, select: { id: true } }));
    case "quotation":
      return !!(await prisma.quote.findFirst({ where: { id: entityId, deletedAt: null }, select: { id: true } }));
    case "order":
      return !!(await prisma.order.findFirst({ where: { id: entityId, deletedAt: null }, select: { id: true } }));
    case "task":
      return !!(await prisma.task.findFirst({ where: { id: entityId, deletedAt: null }, select: { id: true } }));
    case "ticket":
      return !!(await prisma.ticket.findFirst({ where: { id: entityId, deletedAt: null }, select: { id: true } }));
    case "staff":
      return !!(await prisma.staff.findFirst({ where: { id: entityId }, select: { id: true } }));
  }
}

export async function listDocuments(
  query: ListDocumentsQuery,
  principal: Principal,
): Promise<DocumentItem[]> {
  assertCanView(principal, query.entityType);

  const rows = await prisma.document.findMany({
    where: {
      entityType: query.entityType,
      entityId: query.entityId,
      ...(query.includeDeleted ? {} : { deletedAt: null }),
    },
    select: documentSelect,
    orderBy: { createdAt: "desc" },
    take: 100,
  });
  return rows as DocumentItem[];
}

export async function uploadDocument(
  meta: UploadDocumentMeta,
  rawName: string,
  bytes: Uint8Array,
  actor: DocumentActor,
): Promise<DocumentItem> {
  assertCanWrite(actor.principal, meta.entityType);

  if (!(await entityExists(meta.entityType, meta.entityId))) {
    throw new NotFoundError("Target entity not found");
  }

  const file = validateUpload(rawName, bytes);
  const storageKey = buildStorageKey(meta.entityType, meta.entityId, file.extension);
  const driver = getStorageDriver();

  await driver.put(storageKey, file.data);

  try {
    const created = await prisma.document.create({
      data: {
        fileName: file.fileName,
        originalName: file.originalName,
        mimeType: file.mimeType,
        sizeBytes: file.sizeBytes,
        storageKey,
        entityType: meta.entityType,
        entityId: meta.entityId,
        category: meta.category ?? null,
        uploadedById: actor.id,
      },
      select: documentSelect,
    });

    await recordAudit({
      userId: actor.id,
      action: "document.upload",
      entityType: meta.entityType,
      entityId: meta.entityId,
      after: {
        documentId: created.id,
        fileName: created.fileName,
        sizeBytes: created.sizeBytes,
        mimeType: created.mimeType,
        checksum: sha256Hex(file.data),
      },
    });

    return created as DocumentItem;
  } catch (error) {
    // Do not orphan bytes when the DB write fails
    await driver.remove(storageKey);
    throw error;
  }
}

async function getDocumentRow(id: string) {
  const row = await prisma.document.findFirst({
    where: { id, deletedAt: null },
    select: { ...documentSelect, storageKey: true },
  });
  if (!row) {
    throw new NotFoundError("Document not found");
  }
  return row;
}

export async function getDocumentMetadata(id: string, principal: Principal): Promise<DocumentItem> {
  const row = await getDocumentRow(id);
  assertCanView(principal, row.entityType as DocumentEntityType);
  const meta = { ...row } as DocumentItem & { storageKey?: string };
  delete meta.storageKey;
  return meta;
}

export async function getDocumentForDownload(id: string, principal: Principal) {
  const row = await getDocumentRow(id);
  assertCanView(principal, row.entityType as DocumentEntityType);
  const driver = getStorageDriver();
  let data: Uint8Array;
  try {
    data = await driver.get(row.storageKey);
  } catch {
    throw new NotFoundError("File content missing from storage");
  }
  return {
    data,
    mimeType: row.mimeType,
    fileName: row.fileName,
    sizeBytes: row.sizeBytes,
  };
}

export async function deleteDocument(id: string, actor: DocumentActor): Promise<void> {
  const row = await getDocumentRow(id);
  const entityType = row.entityType as DocumentEntityType;

  if (!hasPermission(actor.principal, "documents.delete")) {
    throw new ForbiddenError("Missing permission: documents.delete");
  }
  if (!hasPermission(actor.principal, ENTITY_UPDATE_PERMISSION[entityType])) {
    throw new ForbiddenError(`Missing permission: ${ENTITY_UPDATE_PERMISSION[entityType]}`);
  }

  await prisma.document.update({
    where: { id },
    data: { deletedAt: new Date() },
  });

  await recordAudit({
    userId: actor.id,
    action: "document.delete",
    entityType,
    entityId: row.entityId,
    before: { documentId: id, fileName: row.fileName },
  });
}
