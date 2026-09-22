import type { PermissionCode } from "@/lib/rbac/permissions";

export const DOCUMENT_ENTITY_TYPES = [
  "lead",
  "customer",
  "product",
  "quotation",
  "order",
  "task",
  "ticket",
  "staff",
] as const;

export type DocumentEntityType = (typeof DOCUMENT_ENTITY_TYPES)[number];

export function isDocumentEntityType(value: string): value is DocumentEntityType {
  return (DOCUMENT_ENTITY_TYPES as readonly string[]).includes(value);
}

export const DOCUMENT_CATEGORIES = [
  "design",
  "artwork",
  "contract",
  "invoice",
  "reference",
  "other",
] as const;

export type DocumentCategory = (typeof DOCUMENT_CATEGORIES)[number];

/** Minimum permissions to list/download documents on an entity. */
export const ENTITY_VIEW_PERMISSION: Record<DocumentEntityType, PermissionCode> = {
  lead: "leads.view",
  customer: "customers.view",
  product: "products.view",
  quotation: "quotations.view",
  order: "orders.view",
  task: "tasks.view",
  ticket: "tickets.view",
  staff: "staff.view",
};

/** Minimum permissions to upload/delete documents on an entity. */
export const ENTITY_UPDATE_PERMISSION: Record<DocumentEntityType, PermissionCode> = {
  lead: "leads.update",
  customer: "customers.update",
  product: "products.update",
  quotation: "quotations.update",
  order: "orders.update",
  task: "tasks.update",
  ticket: "tickets.update",
  staff: "staff.update",
};
