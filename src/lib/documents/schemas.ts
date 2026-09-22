import { z } from "zod";
import { DOCUMENT_CATEGORIES, DOCUMENT_ENTITY_TYPES } from "@/lib/documents/constants";

export const listDocumentsQuerySchema = z.object({
  entityType: z.enum(DOCUMENT_ENTITY_TYPES),
  entityId: z.string().trim().min(1).max(100),
  includeDeleted: z.coerce.boolean().default(false),
});

export type ListDocumentsQuery = z.infer<typeof listDocumentsQuerySchema>;

/** Metadata validated before accepting an upload (file bytes handled separately). */
export const uploadDocumentMetaSchema = z.object({
  entityType: z.enum(DOCUMENT_ENTITY_TYPES),
  entityId: z.string().trim().min(1).max(100),
  category: z.enum(DOCUMENT_CATEGORIES).optional().nullable(),
});

export type UploadDocumentMeta = z.infer<typeof uploadDocumentMetaSchema>;
