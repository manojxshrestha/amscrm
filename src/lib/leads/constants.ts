/**
 * Lead lifecycle — configurable strings (not DB enums).
 * Assumption: statuses match AGENTS.md example; admins can extend later via SystemSetting.
 */
export const LEAD_STATUSES = [
  "new",
  "contacted",
  "qualified",
  "requirement_collected",
  "specification",
  "quotation",
  "negotiation",
  "won",
  "lost",
] as const;

export type LeadStatus = (typeof LEAD_STATUSES)[number];

export const OPEN_LEAD_STATUSES: LeadStatus[] = [
  "new",
  "contacted",
  "qualified",
  "requirement_collected",
  "specification",
  "quotation",
  "negotiation",
];

export const LEAD_SOURCES = [
  "website",
  "referral",
  "phone",
  "email",
  "event",
  "walk_in",
  "facebook",
  "whatsapp",
  "instagram",
  "other",
] as const;

export type LeadSource = (typeof LEAD_SOURCES)[number];

export const LEAD_PRIORITIES = ["low", "medium", "high", "urgent"] as const;
export type LeadPriority = (typeof LEAD_PRIORITIES)[number];

export const LEAD_ACTIVITY_TYPES = [
  "note",
  "status_change",
  "assignment",
  "created",
  "email",
  "call",
  "meeting",
  "system",
] as const;
export type LeadActivityType = (typeof LEAD_ACTIVITY_TYPES)[number];

export const FOLLOW_UP_TYPES = [
  "call",
  "email",
  "meeting",
  "reminder",
  "quote_followup",
  "customer_followup",
  "lead_followup",
] as const;
export type FollowUpType = (typeof FOLLOW_UP_TYPES)[number];

export const FOLLOW_UP_STATUSES = ["pending", "completed", "cancelled"] as const;
export type FollowUpStatus = (typeof FOLLOW_UP_STATUSES)[number];

export const PIPELINE_COLUMNS: LeadStatus[] = [
  "new",
  "contacted",
  "qualified",
  "requirement_collected",
  "quotation",
  "negotiation",
];

export function isLeadStatus(value: string): value is LeadStatus {
  return (LEAD_STATUSES as readonly string[]).includes(value);
}

export function isOpenLeadStatus(value: string): boolean {
  return (OPEN_LEAD_STATUSES as readonly string[]).includes(value);
}

export function statusLabel(status: string): string {
  return status.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}
