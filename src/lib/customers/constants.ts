/**
 * Customer lifecycle — configurable strings (not DB enums).
 * Assumption: statuses per AGENTS.md concepts; admins can extend later via SystemSetting.
 */
export const CUSTOMER_STATUSES = ["prospect", "active", "inactive"] as const;
export type CustomerStatus = (typeof CUSTOMER_STATUSES)[number];

export const CUSTOMER_TYPES = ["company", "individual"] as const;
export type CustomerType = (typeof CUSTOMER_TYPES)[number];

export const CUSTOMER_ACTIVITY_TYPES = [
  "note",
  "status_change",
  "assignment",
  "created",
  "email",
  "call",
  "meeting",
  "system",
] as const;
export type CustomerActivityType = (typeof CUSTOMER_ACTIVITY_TYPES)[number];

export function isCustomerStatus(value: string): value is CustomerStatus {
  return (CUSTOMER_STATUSES as readonly string[]).includes(value);
}

export function isCustomerType(value: string): value is CustomerType {
  return (CUSTOMER_TYPES as readonly string[]).includes(value);
}

export function statusLabel(status: string): string {
  return status.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}
