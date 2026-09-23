import { hasPermission, type Principal } from "@/lib/rbac/check";
import {
  DOCUMENT_CATEGORIES,
  ENTITY_UPDATE_PERMISSION,
  ENTITY_VIEW_PERMISSION,
  type DocumentEntityType,
} from "@/lib/documents/constants";

export type DocumentUiFlags = {
  canView: boolean;
  canUpload: boolean;
  canDelete: boolean;
};

/** Client-safe document row (dates serialized as ISO strings). */
export type DocumentsPanelDocument = {
  id: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  category: string | null;
  createdAt: string;
  uploadedBy: { name: string | null; email: string } | null;
};

export function getDocumentUiFlags(
  principal: Principal,
  entityType: DocumentEntityType,
): DocumentUiFlags {
  return {
    canView:
      hasPermission(principal, "documents.view") &&
      hasPermission(principal, ENTITY_VIEW_PERMISSION[entityType]),
    canUpload:
      hasPermission(principal, "documents.create") &&
      hasPermission(principal, ENTITY_UPDATE_PERMISSION[entityType]),
    canDelete:
      hasPermission(principal, "documents.delete") &&
      hasPermission(principal, ENTITY_UPDATE_PERMISSION[entityType]),
  };
}

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return "—";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

const CATEGORY_LABELS: Record<string, string> = {
  design: "Design",
  artwork: "Artwork",
  contract: "Contract",
  invoice: "Invoice",
  reference: "Reference",
  other: "Other",
};

export function documentCategoryLabel(category: string | null): string | null {
  if (!category) return null;
  return CATEGORY_LABELS[category] ?? category;
}

export function formatDocumentDate(value: string | Date): string {
  const date = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString("en-GB");
}

/** Browser `accept` list mirroring the server allowlist extensions. */
export const DOCUMENT_ACCEPT =
  ".png,.jpg,.jpeg,.gif,.webp,.pdf,.txt,.csv,.zip,.docx,.xlsx,.pptx";

export const DOCUMENT_CATEGORY_OPTIONS = DOCUMENT_CATEGORIES.map((value) => ({
  value,
  label: CATEGORY_LABELS[value] ?? value,
}));
