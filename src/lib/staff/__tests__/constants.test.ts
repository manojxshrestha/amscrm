import { describe, expect, it } from "vitest";

import {
  ATTENDANCE_STATUSES,
  EMPLOYMENT_STATUSES,
  LEAVE_PAY_TYPES,
  LEAVE_STATUS_TRANSITIONS,
  LEAVE_STATUSES,
  canTransitionLeave,
  isAttendanceStatus,
  isEmploymentStatus,
  isLeaveStatus,
} from "@/lib/staff/constants";

describe("staff constants", () => {
  it("employment statuses are unique and include active", () => {
    expect(new Set(EMPLOYMENT_STATUSES).size).toBe(EMPLOYMENT_STATUSES.length);
    expect(EMPLOYMENT_STATUSES).toContain("active");
  });

  it("attendance statuses are unique and include corrected", () => {
    expect(new Set(ATTENDANCE_STATUSES).size).toBe(ATTENDANCE_STATUSES.length);
    expect(ATTENDANCE_STATUSES).toContain("corrected");
  });

  it("leave statuses are unique", () => {
    expect(new Set(LEAVE_STATUSES).size).toBe(LEAVE_STATUSES.length);
  });

  it("leave pay types are paid and unpaid", () => {
    expect(LEAVE_PAY_TYPES).toEqual(["paid", "unpaid"]);
  });

  it("type guards work", () => {
    expect(isEmploymentStatus("active")).toBe(true);
    expect(isEmploymentStatus("nope")).toBe(false);
    expect(isAttendanceStatus("present")).toBe(true);
    expect(isAttendanceStatus("nope")).toBe(false);
    expect(isLeaveStatus("pending")).toBe(true);
    expect(isLeaveStatus("nope")).toBe(false);
  });

  it("leave transitions follow the workflow", () => {
    expect(canTransitionLeave("pending", "approved")).toBe(true);
    expect(canTransitionLeave("pending", "rejected")).toBe(true);
    expect(canTransitionLeave("pending", "cancelled")).toBe(true);
    expect(canTransitionLeave("approved", "cancelled")).toBe(true);
    expect(canTransitionLeave("approved", "rejected")).toBe(false);
    expect(canTransitionLeave("rejected", "cancelled")).toBe(false);
    expect(canTransitionLeave("cancelled", "approved")).toBe(false);
  });

  it("terminal leave statuses have no outgoing transitions", () => {
    expect(LEAVE_STATUS_TRANSITIONS.rejected).toEqual([]);
    expect(LEAVE_STATUS_TRANSITIONS.cancelled).toEqual([]);
  });
});
