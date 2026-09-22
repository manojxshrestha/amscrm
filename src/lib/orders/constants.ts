/** Order lifecycle statuses (configurable strings, not DB enums). */
export const ORDER_STATUSES = [
  "new",
  "confirmed",
  "processing",
  "production",
  "ready",
  "delivered",
  "completed",
  "cancelled",
  "on_hold",
] as const;

export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  new: "New",
  confirmed: "Confirmed",
  processing: "Processing",
  production: "Production",
  ready: "Ready",
  delivered: "Delivered",
  completed: "Completed",
  cancelled: "Cancelled",
  on_hold: "On Hold",
};

/** Active pipeline (excludes terminal). */
export const OPEN_ORDER_STATUSES: OrderStatus[] = [
  "new",
  "confirmed",
  "processing",
  "production",
  "ready",
  "delivered",
];

/** Terminal statuses. */
export const FINAL_ORDER_STATUSES: OrderStatus[] = ["completed", "cancelled"];

export function isOrderStatus(value: string): value is OrderStatus {
  return (ORDER_STATUSES as readonly string[]).includes(value);
}

export function isOpenOrderStatus(value: string): boolean {
  return (OPEN_ORDER_STATUSES as readonly string[]).includes(value);
}

export function isFinalOrderStatus(value: string): boolean {
  return (FINAL_ORDER_STATUSES as readonly string[]).includes(value);
}

/**
 * Allowed status transitions (configurable workflow).
 * on_hold can return to prior active states; completed/cancelled are terminal.
 */
export const ORDER_STATUS_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  new: ["confirmed", "cancelled", "on_hold"],
  confirmed: ["processing", "cancelled", "on_hold"],
  processing: ["production", "cancelled", "on_hold"],
  production: ["ready", "cancelled", "on_hold"],
  ready: ["delivered", "cancelled", "on_hold"],
  delivered: ["completed", "on_hold"],
  completed: [],
  cancelled: [],
  on_hold: ["new", "confirmed", "processing", "production", "ready", "delivered", "cancelled"],
};

export function canTransitionOrderStatus(from: string, to: string): boolean {
  if (!isOrderStatus(from) || !isOrderStatus(to)) return false;
  return ORDER_STATUS_TRANSITIONS[from].includes(to);
}

export const ORDER_ACTIVITY_TYPES = [
  "created",
  "status_change",
  "assigned",
  "item_change",
  "converted_from_quote",
  "note",
] as const;

export type OrderActivityType = (typeof ORDER_ACTIVITY_TYPES)[number];

export const ORDER_TEXT_MAX = {
  orderNumber: 64,
  notes: 4000,
  internalNotes: 4000,
  itemDescription: 2000,
  reason: 500,
} as const;

export const ORDER_STATUS_FILTERS = [
  { value: "open", label: "Open" },
  { value: "all", label: "All (including archived)" },
  ...ORDER_STATUSES.map((s) => ({ value: s, label: ORDER_STATUS_LABELS[s] })),
] as const;

/** Format human-readable order number: O-2026-00042 */
export function formatOrderNumber(sequence: number, year = new Date().getFullYear()): string {
  return `O-${year}-${String(sequence).padStart(5, "0")}`;
}
