import "server-only";
import type { Principal } from "@/lib/rbac/check";
import type { DocumentEntityType } from "@/lib/documents/constants";
import { listDocuments, type DocumentItem } from "@/lib/documents/service";
import {
  getDocumentUiFlags,
  type DocumentsPanelDocument,
} from "@/lib/documents/ui";

export type DocumentsPanelData = {
  documents: DocumentsPanelDocument[];
  canView: boolean;
  canUpload: boolean;
  canDelete: boolean;
};

function toPanelDocument(doc: DocumentItem): DocumentsPanelDocument {
  return {
    id: doc.id,
    fileName: doc.fileName,
    mimeType: doc.mimeType,
    sizeBytes: doc.sizeBytes,
    category: doc.category,
    createdAt: doc.createdAt.toISOString(),
    uploadedBy: doc.uploadedBy
      ? { name: doc.uploadedBy.name, email: doc.uploadedBy.email }
      : null,
  };
}

/** Load serializable documents + UI flags for a detail-page Documents panel. */
export async function loadDocumentsPanel(
  principal: Principal,
  entityType: DocumentEntityType,
  entityId: string,
): Promise<DocumentsPanelData> {
  const flags = getDocumentUiFlags(principal, entityType);
  if (!flags.canView) {
    return { documents: [], ...flags };
  }
  const rows = await listDocuments(
    { entityType, entityId, includeDeleted: false },
    principal,
  );
  return {
    documents: rows.map(toPanelDocument),
    ...flags,
  };
}
