/** Staff employment statuses (configurable strings, not DB enums). */
export const EMPLOYMENT_STATUSES = [
  "active",
  "inactive",
  "resigned",
  "suspended",
] as const;
export type EmploymentStatus = (typeof EMPLOYMENT_STATUSES)[number];

export const EMPLOYMENT_STATUS_LABELS: Record<EmploymentStatus, string> = {
  active: "Active",
  inactive: "Inactive",
  resigned: "Resigned",
  suspended: "Suspended",
};

/** Attendance statuses. */
export const ATTENDANCE_STATUSES = [
  "present",
  "late",
  "early_leave",
  "missing",
  "corrected",
] as const;
export type AttendanceStatus = (typeof ATTENDANCE_STATUSES)[number];

export const ATTENDANCE_STATUS_LABELS: Record<AttendanceStatus, string> = {
  present: "Present",
  late: "Late",
  early_leave: "Early Leave",
  missing: "Missing",
  corrected: "Corrected",
};

/** Leave request statuses. */
export const LEAVE_STATUSES = ["pending", "approved", "rejected", "cancelled"] as const;
export type LeaveStatus = (typeof LEAVE_STATUSES)[number];

export const LEAVE_STATUS_LABELS: Record<LeaveStatus, string> = {
  pending: "Pending",
  approved: "Approved",
  rejected: "Rejected",
  cancelled: "Cancelled",
};

export const LEAVE_STATUS_TRANSITIONS: Record<LeaveStatus, LeaveStatus[]> = {
  pending: ["approved", "rejected", "cancelled"],
  approved: ["cancelled"],
  rejected: [],
  cancelled: [],
};

export function isLeaveStatus(value: string): value is LeaveStatus {
  return (LEAVE_STATUSES as readonly string[]).includes(value);
}

export function canTransitionLeave(from: LeaveStatus, to: LeaveStatus): boolean {
  return LEAVE_STATUS_TRANSITIONS[from].includes(to);
}

/** Leave pay types. */
export const LEAVE_PAY_TYPES = ["paid", "unpaid"] as const;
export type LeavePayType = (typeof LEAVE_PAY_TYPES)[number];

export function isEmploymentStatus(value: string): value is EmploymentStatus {
  return (EMPLOYMENT_STATUSES as readonly string[]).includes(value);
}

export function isAttendanceStatus(value: string): value is AttendanceStatus {
  return (ATTENDANCE_STATUSES as readonly string[]).includes(value);
}
