import { describe, expect, it } from "vitest";

import {
  correctAttendanceSchema,
  createAttendanceSchema,
  createDepartmentSchema,
  createLeaveRequestSchema,
  createLeaveTypeSchema,
  createStaffSchema,
  decideLeaveSchema,
  listAttendanceQuerySchema,
  listLeaveQuerySchema,
  listStaffQuerySchema,
  selfAttendanceActionSchema,
  updateStaffSchema,
} from "@/lib/staff/schemas";

describe("staff schemas", () => {
  it("createDepartment requires a name", () => {
    expect(createDepartmentSchema.safeParse({}).success).toBe(false);
    expect(createDepartmentSchema.safeParse({ name: "Sales" }).success).toBe(true);
  });

  it("createStaff requires userId and firstName", () => {
    expect(createStaffSchema.safeParse({}).success).toBe(false);
    expect(
      createStaffSchema.safeParse({ userId: "u1", firstName: "Ada" }).success,
    ).toBe(true);
  });

  it("updateStaff cannot change userId", () => {
    const parsed = updateStaffSchema.safeParse({ userId: "u2", firstName: "Ada" });
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect("userId" in parsed.data).toBe(false);
    }
  });

  it("createAttendance rejects checkOut before checkIn", () => {
    const bad = createAttendanceSchema.safeParse({
      staffId: "s1",
      date: "2026-01-02",
      checkIn: "2026-01-02T10:00:00.000Z",
      checkOut: "2026-01-02T09:00:00.000Z",
    });
    expect(bad.success).toBe(false);

    const good = createAttendanceSchema.safeParse({
      staffId: "s1",
      date: "2026-01-02",
      checkIn: "2026-01-02T09:00:00.000Z",
      checkOut: "2026-01-02T17:00:00.000Z",
    });
    expect(good.success).toBe(true);
  });

  it("correctAttendance requires a reason", () => {
    expect(correctAttendanceSchema.safeParse({ status: "present" }).success).toBe(false);
    expect(
      correctAttendanceSchema.safeParse({ status: "corrected", reason: "Clock forgot" })
        .success,
    ).toBe(true);
  });

  it("selfAttendanceAction accepts empty body and optional notes", () => {
    expect(selfAttendanceActionSchema.safeParse({}).success).toBe(true);
    expect(selfAttendanceActionSchema.safeParse({ notes: "Traffic" }).success).toBe(true);
    expect(
      selfAttendanceActionSchema.safeParse({ notes: "x".repeat(501) }).success,
    ).toBe(false);
  });

  it("createLeaveRequest requires end on or after start", () => {
    const bad = createLeaveRequestSchema.safeParse({
      staffId: "s1",
      leaveTypeId: "l1",
      startDate: "2026-02-10",
      endDate: "2026-02-01",
    });
    expect(bad.success).toBe(false);

    const good = createLeaveRequestSchema.safeParse({
      staffId: "s1",
      leaveTypeId: "l1",
      startDate: "2026-02-01",
      endDate: "2026-02-10",
    });
    expect(good.success).toBe(true);
  });

  it("decideLeave only allows approved or rejected", () => {
    expect(decideLeaveSchema.safeParse({ status: "approved" }).success).toBe(true);
    expect(decideLeaveSchema.safeParse({ status: "pending" }).success).toBe(false);
  });

  it("createLeaveType requires a name", () => {
    expect(createLeaveTypeSchema.safeParse({}).success).toBe(false);
    expect(createLeaveTypeSchema.safeParse({ name: "Annual" }).success).toBe(true);
  });

  it("list schemas apply defaults", () => {
    expect(listStaffQuerySchema.parse({}).page).toBe(1);
    expect(listAttendanceQuerySchema.parse({}).limit).toBe(20);
    expect(listLeaveQuerySchema.parse({}).sort).toBe("startDate");
  });
});
