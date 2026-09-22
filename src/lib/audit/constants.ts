/**
 * Audit action keys. Persisted on AuditLog.action — keep keys stable.
 * Extend as new sensitive operations are wired.
 */
export const AUDIT_ACTIONS = [
  "login.success",
  "login.failure",
  "logout",
  "lead.created",
  "lead.updated",
  "lead.status_change",
  "lead.assigned",
  "lead.deleted",
  "customer.created",
  "customer.updated",
  "customer.status_change",
  "customer.deleted",
  "quote.created",
  "quote.updated",
  "quote.status_change",
  "quote.deleted",
  "order.created",
  "order.updated",
  "order.status_change",
  "order.deleted",
  "staff.created",
  "staff.updated",
  "staff.deleted",
  "attendance.corrected",
  "leave.requested",
  "leave.approved",
  "leave.rejected",
  "leave.cancelled",
  "permission.changed",
  "webhook.enquiry",
  "webhook.rejected",
  "system.error",
] as const;

export type AuditAction = (typeof AUDIT_ACTIONS)[number];

export function isAuditAction(value: string): value is AuditAction {
  return (AUDIT_ACTIONS as readonly string[]).includes(value);
}

export const AUDIT_ACTION_LABELS: Record<AuditAction, string> = {
  "login.success": "Login succeeded",
  "login.failure": "Login failed",
  logout: "Logout",
  "lead.created": "Lead created",
  "lead.updated": "Lead updated",
  "lead.status_change": "Lead status changed",
  "lead.assigned": "Lead assigned",
  "lead.deleted": "Lead deleted",
  "customer.created": "Customer created",
  "customer.updated": "Customer updated",
  "customer.status_change": "Customer status changed",
  "customer.deleted": "Customer deleted",
  "quote.created": "Quotation created",
  "quote.updated": "Quotation updated",
  "quote.status_change": "Quotation status changed",
  "quote.deleted": "Quotation deleted",
  "order.created": "Order created",
  "order.updated": "Order updated",
  "order.status_change": "Order status changed",
  "order.deleted": "Order deleted",
  "staff.created": "Staff created",
  "staff.updated": "Staff updated",
  "staff.deleted": "Staff deleted",
  "attendance.corrected": "Attendance corrected",
  "leave.requested": "Leave requested",
  "leave.approved": "Leave approved",
  "leave.rejected": "Leave rejected",
  "leave.cancelled": "Leave cancelled",
  "permission.changed": "Permissions changed",
  "webhook.enquiry": "Website enquiry accepted",
  "webhook.rejected": "Website webhook rejected",
  "system.error": "System error",
};

export const AUDIT_PAGE_SIZE = 25;
