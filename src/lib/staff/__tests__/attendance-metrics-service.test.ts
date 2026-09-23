import { beforeEach, describe, expect, it, vi } from "vitest";

const staffFindUnique = vi.fn();
const attendanceFindUnique = vi.fn();
const attendanceCreate = vi.fn();
const attendanceUpdate = vi.fn();
const attendanceCount = vi.fn();
const attendanceFindMany = vi.fn();

vi.mock("@/lib/prisma", () => ({
  prisma: {
    staff: {
      findUnique: (...a: unknown[]) => staffFindUnique(...a),
    },
    attendance: {
      findUnique: (...a: unknown[]) => attendanceFindUnique(...a),
      create: (...a: unknown[]) => attendanceCreate(...a),
      update: (...a: unknown[]) => attendanceUpdate(...a),
      count: (...a: unknown[]) => attendanceCount(...a),
      findMany: (...a: unknown[]) => attendanceFindMany(...a),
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

const getSetting = vi.fn();
vi.mock("@/lib/settings/service", () => ({
  getSetting: (...a: unknown[]) => getSetting(...a),
}));

import { correctAttendance, listAttendance, markAttendance } from "@/lib/staff/service";

/**
 * Default settings → Europe/Nicosia (UTC+3 in September 2026).
 * Nicosia wall time H:M → UTC is H-3:M.
 */
function nicosia(h: number, m: number): string {
  return new Date(Date.UTC(2026, 8, 23, h - 3, m, 0, 0)).toISOString();
}

const detailRow = {
  id: "att1",
  date: new Date("2026-09-23"),
  status: "present",
  workMinutes: null as number | null,
  lateMinutes: null as number | null,
  earlyLeaveMinutes: null as number | null,
  notes: null,
  correctionReason: null,
  createdAt: new Date(),
  updatedAt: new Date(),
  checkIn: null as Date | null,
  checkOut: null as Date | null,
  staff: {
    id: "s1",
    firstName: "A",
    lastName: "B",
    employeeNumber: null,
    department: null,
  },
  correctedBy: null,
};

beforeEach(() => {
  vi.clearAllMocks();
  staffFindUnique.mockResolvedValue({ id: "s1" });
  getSetting.mockResolvedValue(null);
  attendanceFindUnique.mockResolvedValue(null);
  attendanceCreate.mockResolvedValue({ id: "att1" });
  attendanceUpdate.mockResolvedValue({ id: "att1" });
  attendanceCount.mockResolvedValue(0);
  attendanceFindMany.mockResolvedValue([]);
});

describe("listAttendance scoping", () => {
  const baseQuery = {
    page: 1,
    limit: 20,
    sort: "date" as const,
    dir: "desc" as const,
  };

  it("does not restrict managers (attendance.manage)", async () => {
    await listAttendance(baseQuery, { userId: "mgr", canViewAll: true });
    const args = attendanceFindMany.mock.calls[0]?.[0] as {
      where: Record<string, unknown>;
    };
    expect(args.where).not.toHaveProperty("AND");
  });

  it("restricts employees to their staff profile", async () => {
    await listAttendance(baseQuery, { userId: "emp", canViewAll: false });
    const args = attendanceFindMany.mock.calls[0]?.[0] as {
      where: { AND?: unknown[] };
    };
    expect(args.where.AND).toEqual([{ staff: { userId: "emp" } }]);
  });

  it("keeps unrestricted when no scope (trusted internal)", async () => {
    await listAttendance(baseQuery);
    const args = attendanceFindMany.mock.calls[0]?.[0] as {
      where: Record<string, unknown>;
    };
    expect(args.where).not.toHaveProperty("AND");
  });
});

describe("markAttendance late/early computation (Europe/Nicosia)", () => {
  it("computes late minutes and derives late status when status omitted", async () => {
    attendanceFindUnique
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({
        ...detailRow,
        checkIn: new Date(nicosia(9, 20)),
        status: "late",
        lateMinutes: 20,
      });

    const result = await markAttendance({
      staffId: "s1",
      date: "2026-09-23",
      checkIn: nicosia(9, 20),
      notes: undefined,
    });

    const createData = (attendanceCreate.mock.calls[0]?.[0] as { data: Record<string, unknown> })
      .data;
    expect(createData.lateMinutes).toBe(20);
    expect(createData.earlyLeaveMinutes).toBeNull();
    expect(createData.status).toBe("late");
    expect(result.status).toBe("late");
  });

  it("computes early leave and derives early_leave when on time in", async () => {
    attendanceFindUnique
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({
        ...detailRow,
        checkIn: new Date(nicosia(9, 0)),
        checkOut: new Date(nicosia(16, 0)),
        status: "early_leave",
        lateMinutes: 0,
        earlyLeaveMinutes: 60,
        workMinutes: 420,
      });

    const result = await markAttendance({
      staffId: "s1",
      date: "2026-09-23",
      checkIn: nicosia(9, 0),
      checkOut: nicosia(16, 0),
      notes: undefined,
    });

    const createData = (attendanceCreate.mock.calls[0]?.[0] as { data: Record<string, unknown> })
      .data;
    expect(createData.lateMinutes).toBe(0);
    expect(createData.earlyLeaveMinutes).toBe(60);
    expect(createData.status).toBe("early_leave");
    expect(result.workMinutes).toBe(420);
  });

  it("respects explicit status while still computing minutes", async () => {
    attendanceFindUnique
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({
        ...detailRow,
        checkIn: new Date(nicosia(9, 15)),
        status: "corrected",
        lateMinutes: 15,
      });

    await markAttendance({
      staffId: "s1",
      date: "2026-09-23",
      checkIn: nicosia(9, 15),
      status: "corrected",
      notes: undefined,
    });

    const createData = (attendanceCreate.mock.calls[0]?.[0] as { data: Record<string, unknown> })
      .data;
    expect(createData.status).toBe("corrected");
    expect(createData.lateMinutes).toBe(15);
  });

  it("uses configured work start from SystemSetting", async () => {
    getSetting.mockImplementation((key: string) =>
      Promise.resolve(key === "attendance.work_start" ? "08:00" : null),
    );
    attendanceFindUnique
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({
        ...detailRow,
        checkIn: new Date(nicosia(8, 30)),
        status: "late",
        lateMinutes: 30,
      });

    await markAttendance({
      staffId: "s1",
      date: "2026-09-23",
      checkIn: nicosia(8, 30),
      notes: undefined,
    });

    const createData = (attendanceCreate.mock.calls[0]?.[0] as { data: Record<string, unknown> })
      .data;
    expect(createData.lateMinutes).toBe(30);
  });
});

describe("correctAttendance recomputes late/early", () => {
  it("recomputes from corrected times, clears workMinutes when incomplete, and audits", async () => {
    attendanceFindUnique
      .mockResolvedValueOnce({
        id: "att1",
        staffId: "s1",
        date: new Date("2026-09-23"),
        checkIn: new Date(nicosia(10, 0)),
        checkOut: null,
        status: "present",
        workMinutes: 480,
        lateMinutes: null,
        earlyLeaveMinutes: null,
        notes: null,
      })
      .mockResolvedValueOnce({
        ...detailRow,
        checkIn: new Date(nicosia(9, 5)),
        checkOut: null,
        status: "corrected",
        lateMinutes: 5,
        workMinutes: null,
        correctionReason: "Clock wrong",
      });

    const result = await correctAttendance(
      "att1",
      { checkIn: nicosia(9, 5), checkOut: null, reason: "Clock wrong", notes: undefined },
      { id: "mgr" },
    );

    const updateData = (attendanceUpdate.mock.calls[0]?.[0] as { data: Record<string, unknown> })
      .data;
    expect(updateData.lateMinutes).toBe(5);
    expect(updateData.earlyLeaveMinutes).toBeNull();
    expect(updateData.workMinutes).toBeNull();
    expect(updateData.status).toBe("corrected");
    expect(recordAudit).toHaveBeenCalled();
    expect(result.lateMinutes).toBe(5);
  });
});
