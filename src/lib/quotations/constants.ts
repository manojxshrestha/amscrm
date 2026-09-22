/** Quotation lifecycle statuses (configurable strings, not DB enums). */
export const QUOTE_STATUSES = [
  "draft",
  "sent",
  "viewed",
  "negotiation",
  "accepted",
  "rejected",
  "expired",
  "cancelled",
] as const;

export type QuoteStatus = (typeof QUOTE_STATUSES)[number];

export const QUOTE_STATUS_LABELS: Record<QuoteStatus, string> = {
  draft: "Draft",
  sent: "Sent",
  viewed: "Viewed",
  negotiation: "Negotiation",
  accepted: "Accepted",
  rejected: "Rejected",
  expired: "Expired",
  cancelled: "Cancelled",
};

/** Statuses considered open / awaiting a decision. */
export const OPEN_QUOTE_STATUSES: QuoteStatus[] = [
  "draft",
  "sent",
  "viewed",
  "negotiation",
];

/** Terminal statuses — no further edits without creating a new revision/version. */
export const FINAL_QUOTE_STATUSES: QuoteStatus[] = [
  "accepted",
  "rejected",
  "expired",
  "cancelled",
];

export function isQuoteStatus(value: string): value is QuoteStatus {
  return (QUOTE_STATUSES as readonly string[]).includes(value);
}

export function isOpenQuoteStatus(value: string): boolean {
  return (OPEN_QUOTE_STATUSES as readonly string[]).includes(value);
}

export function isFinalQuoteStatus(value: string): boolean {
  return (FINAL_QUOTE_STATUSES as readonly string[]).includes(value);
}

/**
 * Allowed status transitions. Configurable workflow — not an undocumented AMS Box rule.
 * Draft can reach most states; accepted/rejected/expired/cancelled are terminal.
 */
export const QUOTE_STATUS_TRANSITIONS: Record<QuoteStatus, QuoteStatus[]> = {
  draft: ["sent", "cancelled"],
  sent: ["viewed", "negotiation", "accepted", "rejected", "expired", "cancelled"],
  viewed: ["negotiation", "accepted", "rejected", "expired", "cancelled"],
  negotiation: ["sent", "accepted", "rejected", "cancelled"],
  accepted: [],
  rejected: [],
  expired: [],
  cancelled: [],
};

export function canTransitionQuoteStatus(from: string, to: string): boolean {
  if (!isQuoteStatus(from) || !isQuoteStatus(to)) return false;
  return QUOTE_STATUS_TRANSITIONS[from].includes(to);
}

/** Activity types recorded on the quote timeline. */
export const QUOTE_ACTIVITY_TYPES = [
  "created",
  "status_change",
  "revision",
  "sent",
  "assigned",
  "item_change",
  "converted",
  "note",
] as const;

export type QuoteActivityType = (typeof QUOTE_ACTIVITY_TYPES)[number];

/** Max lengths for free-text fields. */
export const QUOTE_TEXT_MAX = {
  quoteNumber: 64,
  notes: 4000,
  internalNotes: 4000,
  terms: 8000,
  itemDescription: 2000,
  reason: 500,
} as const;

/** Status filter presets for list UI. */
export const QUOTE_STATUS_FILTERS = [
  { value: "open", label: "Open" },
  { value: "all", label: "All (including archived)" },
  ...QUOTE_STATUSES.map((s) => ({ value: s, label: QUOTE_STATUS_LABELS[s] })),
] as const;

/**
 * Format a human-readable quote number from a sequence.
 * Example: Q-2026-00042 → nextQuoteNumber(42) with year prefix.
 */
export function formatQuoteNumber(sequence: number, year = new Date().getFullYear()): string {
  return `Q-${year}-${String(sequence).padStart(5, "0")}`;
}
