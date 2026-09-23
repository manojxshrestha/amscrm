/**
 * In-app notification event types.
 * Extend this list as new events are wired; keep keys stable (they persist on rows).
 */
export const NOTIFICATION_TYPES = [
  "lead.assigned",
  "lead.follow_up_due",
  "lead.follow_up_overdue",
  "quote.assigned",
  "quote.accepted",
  "quote.rejected",
  "quote.expiring",
  "order.assigned",
  "order.status_changed",
  "task.assigned",
  "ticket.assigned",
  "leave.requested",
  "leave.approved",
  "leave.rejected",
  "message.received",
  "system",
] as const;

export type NotificationType = (typeof NOTIFICATION_TYPES)[number];

export function isNotificationType(value: string): value is NotificationType {
  return (NOTIFICATION_TYPES as readonly string[]).includes(value);
}

/** Human labels for the notifications screen filter. */
export const NOTIFICATION_TYPE_LABELS: Record<NotificationType, string> = {
  "lead.assigned": "Lead assigned",
  "lead.follow_up_due": "Follow-up due",
  "lead.follow_up_overdue": "Follow-up overdue",
  "quote.assigned": "Quote assigned",
  "quote.accepted": "Quote accepted",
  "quote.rejected": "Quote rejected",
  "quote.expiring": "Quote expiring",
  "order.assigned": "Order assigned",
  "order.status_changed": "Order status change",
  "task.assigned": "Task assigned",
  "ticket.assigned": "Ticket assigned",
  "leave.requested": "Leave requested",
  "leave.approved": "Leave approved",
  "leave.rejected": "Leave rejected",
  "message.received": "New message",
  system: "System",
};

export const NOTIFICATION_PAGE_SIZE = 20;
