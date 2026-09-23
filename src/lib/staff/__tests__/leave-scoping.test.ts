import { beforeEach, describe, expect, it, vi } from "vitest";
import { ForbiddenError, NotFoundError } from "@/lib/errors";

const leaveRequestCount = vi.fn();
const leaveRequestFindMany = vi.fn();
const leaveRequestFindUnique = vi.fn();
const leaveRequestCreate = vi.fn();
const leaveRequestUpdate = vi.fn();
const staffFindUnique = vi.fn();
const leaveTypeFindFirst = vi.fn();
const userFindMany = vi.fn();

vi.mock("@/lib/prisma", () => ({
  prisma: {
    leaveRequest: {
      count: (...a: unknown[]) => leaveRequestCount(...a),
      findMany: (...a: unknown[]) => leaveRequestFindMany(...a),
      findUnique: (...a: unknown[]) => leaveRequestFindUnique(...a),
      create: (...a: unknown[]) => leaveRequestCreate(...a),
      update: (...a: unknown[]) => leaveRequestUpdate(...a),
    },
    staff: {
      findUnique: (...a: unknown[]) => staffFindUnique(...a),
    },
    leaveType: {
      findFirst: (...a: unknown[]) => leaveTypeFindFirst(...a),
    },
    user: {
      findMany: (...a: unknown[]) => userFindMany(...a),
    },
    systemSetting: {
      findUnique: vi.fn().mockResolvedValue(null),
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
  createLeaveRequest,
  getLeaveRequest,
  listLeaveRequests,
} from "@/lib/staff/service";

const baseQuery = {
  page: 1,
  limit: 20,
  sort: "startDate" as const,
  dir: "desc" as const,
};

const managerScope = { userId: "mgr", canViewAll: true };
const employeeScope = { userId: "emp", canViewAll: false };

beforeEach(() => {
  vi.clearAllMocks();
  leaveRequestCount.mockResolvedValue(1);
  leaveRequestFindMany.mockResolvedValue([]);
});

describe("listLeaveRequests scoping", () => {
  it("does not restrict managers (leave.manage)", async () => {
    await listLeaveRequests(baseQuery, managerScope);
    const where = leaveRequestFindMany.mock.calls[0]?.[0] as {
      where: Record<string, unknown>;
    };
    expect(where.where).not.toHaveProperty("AND");
  });

  it("restricts employees to their staff profile", async () => {
    await listLeaveRequests(baseQuery, employeeScope);
    const where = leaveRequestFindMany.mock.calls[0]?.[0] as {
      where: { AND?: unknown[] };
    };
    expect(where.where.AND).toEqual([{ staff: { userId: "emp" } }]);
  });

  it("keeps unrestricted when no scope (trusted internal)", async () => {
    await listLeaveRequests(baseQuery);
    const where = leaveRequestFindMany.mock.calls[0]?.[0] as {
      where: Record<string, unknown>;
    };
    expect(where.where).not.toHaveProperty("AND");
  });
});

describe("getLeaveRequest scoping", () => {
  const ownRow = {
    id: "lr1",
    staff: { id: "s1", firstName: "A", lastName: "B", employeeNumber: null, userId: "emp" },
    leaveType: { id: "l1", name: "Annual", payType: "paid" },
    decidedBy: null,
  };

  it("returns own request for employee", async () => {
    leaveRequestFindUnique.mockResolvedValue(ownRow);
    const result = await getLeaveRequest("lr1", employeeScope);
    expect(result.id).toBe("lr1");
  });

  it("hides other users' requests from employee (IDOR)", async () => {
    leaveRequestFindUnique.mockResolvedValue({
      ...ownRow,
      staff: { ...ownRow.staff, userId: "someone-else" },
    });
    await expect(getLeaveRequest("lr1", employeeScope)).rejects.toThrow(NotFoundError);
  });

  it("allows manager to read any request", async () => {
    leaveRequestFindUnique.mockResolvedValue({
      ...ownRow,
      staff: { ...ownRow.staff, userId: "someone-else" },
    });
    const result = await getLeaveRequest("lr1", managerScope);
    expect(result.id).toBe("lr1");
  });
});

describe("createLeaveRequest scoping", () => {
  const input = {
    staffId: "s1",
    leaveTypeId: "l1",
    startDate: "2026-10-01",
    endDate: "2026-10-02",
    reason: undefined,
  };

  it("blocks employee filing for another staff member", async () => {
    staffFindUnique.mockResolvedValue({ id: "s-own" });
    await expect(createLeaveRequest({ ...input, staffId: "s-other" }, employeeScope)).rejects.toThrow(
      ForbiddenError,
    );
    expect(leaveRequestCreate).not.toHaveBeenCalled();
  });

  it("allows employee filing for own staff profile", async () => {
    staffFindUnique
      .mockResolvedValueOnce({ id: "s1" }) // own lookup
      .mockResolvedValueOnce({ id: "s1" }); // staff assert
    leaveTypeFindFirst.mockResolvedValue({ id: "l1" });
    leaveRequestCreate.mockResolvedValue({ id: "lr1" });
    leaveRequestFindUnique.mockResolvedValue({
      id: "lr1",
      startDate: new Date("2026-10-01"),
      endDate: new Date("2026-10-02"),
      reason: null,
      status: "pending",
      decisionNotes: null,
      decidedAt: null,
      cancelledAt: null,
      createdAt: new Date(),
      updatedAt: new Date(),
      staff: {
        id: "s1",
        firstName: "A",
        lastName: "B",
        employeeNumber: null,
        department: null,
      },
      leaveType: { id: "l1", name: "Annual", payType: "paid" },
      decidedBy: null,
    });
    userFindMany.mockResolvedValue([]);

    const result = await createLeaveRequest(input, employeeScope);
    expect(result.id).toBe("lr1");
    expect(leaveRequestCreate).toHaveBeenCalledTimes(1);
  });

  it("allows manager filing for any staff", async () => {
    staffFindUnique.mockResolvedValue({ id: "s-other" });
    leaveTypeFindFirst.mockResolvedValue({ id: "l1" });
    leaveRequestCreate.mockResolvedValue({ id: "lr2" });
    leaveRequestFindUnique.mockResolvedValue({
      id: "lr2",
      startDate: new Date("2026-10-01"),
      endDate: new Date("2026-10-02"),
      reason: null,
      status: "pending",
      decisionNotes: null,
      decidedAt: null,
      cancelledAt: null,
      createdAt: new Date(),
      updatedAt: new Date(),
      staff: {
        id: "s-other",
        firstName: "A",
        lastName: "B",
        employeeNumber: null,
        department: null,
      },
      leaveType: { id: "l1", name: "Annual", payType: "paid" },
      decidedBy: null,
    });
    userFindMany.mockResolvedValue([]);

    const result = await createLeaveRequest(
      { ...input, staffId: "s-other" },
      managerScope,
    );
    expect(result.id).toBe("lr2");
  });

  it("blocks employee with no staff profile", async () => {
    staffFindUnique.mockResolvedValue(null);
    await expect(createLeaveRequest(input, employeeScope)).rejects.toThrow(ForbiddenError);
  });
});
