import { beforeEach, describe, expect, it, vi } from "vitest";
import { ConflictError, ValidationError } from "@/lib/errors";

const staffFindUnique = vi.fn();
const attendanceFindUnique = vi.fn();
const attendanceCreate = vi.fn();
const attendanceUpdate = vi.fn();

vi.mock("@/lib/prisma", () => ({
  prisma: {
    staff: {
      findUnique: (...a: unknown[]) => staffFindUnique(...a),
    },
    attendance: {
      findUnique: (...a: unknown[]) => attendanceFindUnique(...a),
      create: (...a: unknown[]) => attendanceCreate(...a),
      update: (...a: unknown[]) => attendanceUpdate(...a),
    },
  },
}));

const recordAudit = vi.fn();
vi.mock("@/lib/audit/service", () => ({
  recordAudit: (...a: unknown[]) => recordAudit(...a),
}));

const notify = vi.fn();
const notifyMany = vi.fn();
vi.mock("@/lib/notifications/service", () => ({
  notify: (...a: unknown[]) => notify(...a),
  notifyMany: (...a: unknown[]) => notifyMany(...a),
}));

vi.mock("@/lib/settings/service", () => ({
  getSetting: vi.fn().mockResolvedValue(null),
}));

import {
  getMyAttendanceToday,
  selfCheckIn,
  selfCheckOut,
} from "@/lib/staff/service";

const activeStaff = {
  id: "st1",
  firstName: "Ana",
  lastName: "Papadaki",
  employmentStatus: "active",
};

beforeEach(() => {
  vi.clearAllMocks();
  staffFindUnique.mockResolvedValue(activeStaff);
  attendanceFindUnique.mockResolvedValue(null);
  attendanceCreate.mockResolvedValue({ id: "att1" });
  attendanceUpdate.mockResolvedValue({ id: "att1" });
});

describe("getMyAttendanceToday", () => {
  it("returns hasStaffProfile=false when no staff profile", async () => {
    staffFindUnique.mockResolvedValue(null);
    const result = await getMyAttendanceToday("u1");
    expect(result.hasStaffProfile).toBe(false);
    expect(result.canCheckIn).toBe(false);
    expect(result.canCheckOut).toBe(false);
    expect(result.staffId).toBeNull();
  });

  it("allows check-in when no row for today", async () => {
    attendanceFindUnique.mockResolvedValue(null);
    const result = await getMyAttendanceToday("u1");
    expect(result.hasStaffProfile).toBe(true);
    expect(result.canCheckIn).toBe(true);
    expect(result.canCheckOut).toBe(false);
    expect(result.isComplete).toBe(false);
  });

  it("allows check-out when checked in but not out", async () => {
    attendanceFindUnique.mockResolvedValue({
      checkIn: new Date("2026-09-23T08:00:00.000Z"),
      checkOut: null,
      status: "present",
      workMinutes: null,
    });
    const result = await getMyAttendanceToday("u1");
    expect(result.canCheckIn).toBe(false);
    expect(result.canCheckOut).toBe(true);
    expect(result.isComplete).toBe(false);
    expect(result.checkIn).toBe("2026-09-23T08:00:00.000Z");
  });

  it("disables both when day is complete", async () => {
    attendanceFindUnique.mockResolvedValue({
      checkIn: new Date("2026-09-23T08:00:00.000Z"),
      checkOut: new Date("2026-09-23T16:00:00.000Z"),
      status: "present",
      workMinutes: 480,
    });
    const result = await getMyAttendanceToday("u1");
    expect(result.canCheckIn).toBe(false);
    expect(result.canCheckOut).toBe(false);
    expect(result.isComplete).toBe(true);
    expect(result.workMinutes).toBe(480);
  });

  it("blocks inactive staff from punching", async () => {
    staffFindUnique.mockResolvedValue({ ...activeStaff, employmentStatus: "resigned" });
    const result = await getMyAttendanceToday("u1");
    expect(result.hasStaffProfile).toBe(true);
    expect(result.canCheckIn).toBe(false);
    expect(result.canCheckOut).toBe(false);
  });
});

describe("selfCheckIn", () => {
  it("creates a new attendance row when none exists", async () => {
    attendanceFindUnique
      .mockResolvedValueOnce(null) // initial lookup in selfCheckIn
      .mockResolvedValueOnce({
        // re-read in getMyAttendanceToday
        checkIn: new Date("2026-09-23T08:00:00.000Z"),
        checkOut: null,
        status: "present",
        workMinutes: null,
      });
    const result = await selfCheckIn("u1");
    expect(attendanceCreate).toHaveBeenCalledTimes(1);
    expect(attendanceUpdate).not.toHaveBeenCalled();
    expect(result.canCheckIn).toBe(false);
    expect(result.canCheckOut).toBe(true);
    expect(result.checkIn).toBeTruthy();
  });

  it("fills check-in on an existing empty row", async () => {
    attendanceFindUnique
      .mockResolvedValueOnce({
        id: "att1",
        checkIn: null,
        checkOut: null,
      })
      .mockResolvedValueOnce({
        checkIn: new Date("2026-09-23T08:00:00.000Z"),
        checkOut: null,
        status: "present",
        workMinutes: null,
      });
    const result = await selfCheckIn("u1");
    expect(attendanceUpdate).toHaveBeenCalledTimes(1);
    expect(attendanceCreate).not.toHaveBeenCalled();
    expect(result.checkIn).toBeTruthy();
  });

  it("conflicts when already checked in", async () => {
    attendanceFindUnique.mockResolvedValue({
      id: "att1",
      checkIn: new Date("2026-09-23T08:00:00.000Z"),
      checkOut: null,
    });
    await expect(selfCheckIn("u1")).rejects.toThrow(ConflictError);
    expect(attendanceCreate).not.toHaveBeenCalled();
    expect(attendanceUpdate).not.toHaveBeenCalled();
  });

  it("rejects when no staff profile", async () => {
    staffFindUnique.mockResolvedValue(null);
    await expect(selfCheckIn("u1")).rejects.toThrow(ValidationError);
  });

  it("rejects inactive staff", async () => {
    staffFindUnique.mockResolvedValue({ ...activeStaff, employmentStatus: "inactive" });
    await expect(selfCheckIn("u1")).rejects.toThrow(ValidationError);
  });
});

describe("selfCheckOut", () => {
  it("records check-out and work minutes", async () => {
    const checkIn = new Date(Date.now() - 2 * 60 * 60 * 1000);
    attendanceFindUnique
      .mockResolvedValueOnce({
        id: "att1",
        checkIn,
        checkOut: null,
        notes: null,
      })
      .mockResolvedValueOnce({
        checkIn,
        checkOut: new Date(),
        status: "present",
        workMinutes: 120,
      });

    const result = await selfCheckOut("u1");
    expect(attendanceUpdate).toHaveBeenCalledTimes(1);
    const data = attendanceUpdate.mock.calls[0]?.[0] as {
      data: { checkOut: Date; workMinutes: number };
    };
    expect(data.data.checkOut).toBeInstanceOf(Date);
    expect(data.data.workMinutes).toBeGreaterThanOrEqual(119);
    expect(result.isComplete).toBe(true);
    expect(result.canCheckOut).toBe(false);
  });

  it("conflicts when not checked in yet", async () => {
    attendanceFindUnique.mockResolvedValue({
      id: "att1",
      checkIn: null,
      checkOut: null,
    });
    await expect(selfCheckOut("u1")).rejects.toThrow(ConflictError);
    expect(attendanceUpdate).not.toHaveBeenCalled();
  });

  it("conflicts when already checked out", async () => {
    attendanceFindUnique.mockResolvedValue({
      id: "att1",
      checkIn: new Date("2026-09-23T08:00:00.000Z"),
      checkOut: new Date("2026-09-23T16:00:00.000Z"),
    });
    await expect(selfCheckOut("u1")).rejects.toThrow(ConflictError);
    expect(attendanceUpdate).not.toHaveBeenCalled();
  });

  it("rejects when no staff profile", async () => {
    staffFindUnique.mockResolvedValue(null);
    await expect(selfCheckOut("u1")).rejects.toThrow(ValidationError);
  });
});
