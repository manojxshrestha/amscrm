import "server-only";
import { Prisma } from "@prisma/client";

import { prisma } from "@/lib/prisma";
import { ConflictError, ForbiddenError, NotFoundError, ValidationError } from "@/lib/errors";
import {
  canTransitionLeave,
  isLeaveStatus,
} from "@/lib/staff/constants";
import {
  TIMEZONE_SETTING_KEY,
  WORK_END_SETTING_KEY,
  WORK_START_SETTING_KEY,
  computeEarlyLeaveMinutes,
  computeLateMinutes,
  deriveAttendanceStatus,
  resolveTimezone,
  resolveWorkSchedule,
} from "@/lib/staff/attendance-metrics";
import { getSetting } from "@/lib/settings/service";
import type {
  CancelLeaveInput,
  CorrectAttendanceInput,
  CreateAttendanceInput,
  CreateDepartmentInput,
  CreateLeaveRequestInput,
  CreateLeaveTypeInput,
  CreateStaffInput,
  DecideLeaveInput,
  ListAttendanceQuery,
  ListLeaveQuery,
  ListStaffQuery,
  SelfAttendanceActionInput,
  UpdateDepartmentInput,
  UpdateLeaveTypeInput,
  UpdateStaffInput,
  MyAttendanceToday,
} from "@/lib/staff/schemas";
import { notify, notifyMany } from "@/lib/notifications/service";
import { recordAudit } from "@/lib/audit/service";

export type StaffActor = { id: string };

export type Paged<T> = {
  items: T[];
  total: number;
  page: number;
  limit: number;
  pageCount: number;
};

const userSelect = { id: true, name: true, email: true } as const;

const staffListSelect = {
  id: true,
  employeeNumber: true,
  firstName: true,
  lastName: true,
  position: true,
  employmentStatus: true,
  joiningDate: true,
  phone: true,
  createdAt: true,
  updatedAt: true,
  user: { select: userSelect },
  department: { select: { id: true, name: true } },
  manager: { select: { id: true, firstName: true, lastName: true } },
  _count: { select: { attendance: true, leaveRequests: true, directReports: true } },
} as const;

export type StaffListItem = Prisma.StaffGetPayload<{ select: typeof staffListSelect }>;

const staffDetailInclude = {
  user: { select: userSelect },
  department: { select: { id: true, name: true, isActive: true } },
  manager: { select: { id: true, firstName: true, lastName: true, position: true } },
  directReports: {
    select: { id: true, firstName: true, lastName: true, position: true, employmentStatus: true },
    orderBy: { firstName: "asc" as const },
  },
  attendance: {
    orderBy: { date: "desc" as const },
    take: 30,
  },
  leaveRequests: {
    orderBy: { startDate: "desc" as const },
    take: 30,
    include: {
      leaveType: { select: { id: true, name: true, payType: true } },
      decidedBy: { select: userSelect },
    },
  },
};

export type StaffDetail = Prisma.StaffGetPayload<{ include: typeof staffDetailInclude }>;

const attendanceListSelect = {
  id: true,
  date: true,
  checkIn: true,
  checkOut: true,
  status: true,
  workMinutes: true,
  lateMinutes: true,
  earlyLeaveMinutes: true,
  notes: true,
  correctionReason: true,
  createdAt: true,
  updatedAt: true,
  staff: {
    select: {
      id: true,
      firstName: true,
      lastName: true,
      employeeNumber: true,
      department: { select: { id: true, name: true } },
    },
  },
  correctedBy: { select: userSelect },
} as const;

export type AttendanceListItem = Prisma.AttendanceGetPayload<{
  select: typeof attendanceListSelect;
}>;

const leaveListSelect = {
  id: true,
  startDate: true,
  endDate: true,
  reason: true,
  status: true,
  decisionNotes: true,
  decidedAt: true,
  cancelledAt: true,
  createdAt: true,
  updatedAt: true,
  staff: {
    select: {
      id: true,
      firstName: true,
      lastName: true,
      employeeNumber: true,
      userId: true,
      department: { select: { id: true, name: true } },
    },
  },
  leaveType: { select: { id: true, name: true, payType: true } },
  decidedBy: { select: userSelect },
} as const;

export type LeaveListItem = Prisma.LeaveRequestGetPayload<{ select: typeof leaveListSelect }>;

/* ---------- departments ---------- */

export async function listDepartments() {
  return prisma.department.findMany({
    orderBy: { name: "asc" },
    include: { _count: { select: { staff: true } } },
  });
}

export async function getDepartment(id: string) {
  const dept = await prisma.department.findUnique({
    where: { id },
    include: { _count: { select: { staff: true } } },
  });
  if (!dept) throw new NotFoundError("Department not found");
  return dept;
}

export async function createDepartment(input: CreateDepartmentInput) {
  const existing = await prisma.department.findUnique({
    where: { name: input.name },
    select: { id: true },
  });
  if (existing) throw new ValidationError("A department with this name already exists");
  return prisma.department.create({
    data: {
      name: input.name,
      description: input.description,
      isActive: input.isActive ?? true,
    },
  });
}

export async function updateDepartment(id: string, input: UpdateDepartmentInput) {
  await getDepartment(id);
  if (input.name) {
    const existing = await prisma.department.findFirst({
      where: { name: input.name, NOT: { id } },
      select: { id: true },
    });
    if (existing) throw new ValidationError("A department with this name already exists");
  }
  return prisma.department.update({
    where: { id },
    data: {
      ...(input.name !== undefined ? { name: input.name } : {}),
      ...(input.description !== undefined ? { description: input.description } : {}),
      ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
    },
  });
}

export async function deleteDepartment(id: string) {
  await getDepartment(id);
  const staffCount = await prisma.staff.count({ where: { departmentId: id } });
  if (staffCount > 0) {
    throw new ValidationError("Cannot delete a department that still has staff assigned");
  }
  await prisma.department.delete({ where: { id } });
}

/* ---------- staff ---------- */

export async function listStaff(query: ListStaffQuery): Promise<Paged<StaffListItem>> {
  const where: Prisma.StaffWhereInput = {
    ...(query.departmentId ? { departmentId: query.departmentId } : {}),
    ...(query.employmentStatus ? { employmentStatus: query.employmentStatus } : {}),
    ...(query.search
      ? {
          OR: [
            { firstName: { contains: query.search, mode: "insensitive" } },
            { lastName: { contains: query.search, mode: "insensitive" } },
            { employeeNumber: { contains: query.search, mode: "insensitive" } },
            { position: { contains: query.search, mode: "insensitive" } },
            { user: { email: { contains: query.search, mode: "insensitive" } } },
          ],
        }
      : {}),
  };

  const orderBy: Prisma.StaffOrderByWithRelationInput =
    query.sort === "name"
      ? { firstName: query.dir }
      : query.sort === "joined"
        ? { joiningDate: query.dir }
        : { createdAt: query.dir };

  const [total, items] = await Promise.all([
    prisma.staff.count({ where }),
    prisma.staff.findMany({
      where,
      select: staffListSelect,
      orderBy,
      skip: (query.page - 1) * query.limit,
      take: query.limit,
    }),
  ]);

  return {
    items,
    total,
    page: query.page,
    limit: query.limit,
    pageCount: Math.max(1, Math.ceil(total / query.limit)),
  };
}

export async function getStaff(id: string): Promise<StaffDetail> {
  const staff = await prisma.staff.findUnique({
    where: { id },
    include: staffDetailInclude,
  });
  if (!staff) throw new NotFoundError("Staff member not found");
  return staff;
}

async function assertUserActive(userId: string): Promise<void> {
  const user = await prisma.user.findFirst({
    where: { id: userId, isActive: true },
    select: { id: true },
  });
  if (!user) throw new ValidationError("User not found or inactive");
}

async function assertDepartment(departmentId: string): Promise<void> {
  const dept = await prisma.department.findUnique({
    where: { id: departmentId },
    select: { id: true },
  });
  if (!dept) throw new ValidationError("Department not found");
}

async function assertManager(managerId: string, excludeStaffId?: string): Promise<void> {
  const manager = await prisma.staff.findUnique({
    where: { id: managerId },
    select: { id: true },
  });
  if (!manager) throw new ValidationError("Manager not found");
  if (excludeStaffId && managerId === excludeStaffId) {
    throw new ValidationError("A staff member cannot be their own manager");
  }
}

export async function createStaff(input: CreateStaffInput): Promise<StaffDetail> {
  await assertUserActive(input.userId);
  const existing = await prisma.staff.findUnique({
    where: { userId: input.userId },
    select: { id: true },
  });
  if (existing) throw new ValidationError("This user already has a staff profile");
  if (input.departmentId) await assertDepartment(input.departmentId);
  if (input.managerId) await assertManager(input.managerId);

  const staff = await prisma.staff.create({
    data: {
      userId: input.userId,
      employeeNumber: input.employeeNumber,
      firstName: input.firstName,
      lastName: input.lastName,
      departmentId: input.departmentId,
      position: input.position,
      employmentStatus: input.employmentStatus ?? "active",
      joiningDate: input.joiningDate ? new Date(input.joiningDate) : null,
      leavingDate: input.leavingDate ? new Date(input.leavingDate) : null,
      managerId: input.managerId,
      phone: input.phone,
      emergencyContact: input.emergencyContact,
      notes: input.notes,
    },
  });
  return getStaff(staff.id);
}

export async function updateStaff(id: string, input: UpdateStaffInput): Promise<StaffDetail> {
  await getStaff(id);
  if (input.departmentId) await assertDepartment(input.departmentId);
  if (input.managerId) await assertManager(input.managerId, id);

  return prisma.staff
    .update({
      where: { id },
      data: {
        ...(input.employeeNumber !== undefined
          ? { employeeNumber: input.employeeNumber || null }
          : {}),
        ...(input.firstName !== undefined ? { firstName: input.firstName } : {}),
        ...(input.lastName !== undefined ? { lastName: input.lastName || null } : {}),
        ...(input.departmentId !== undefined
          ? { departmentId: input.departmentId || null }
          : {}),
        ...(input.position !== undefined ? { position: input.position || null } : {}),
        ...(input.employmentStatus !== undefined
          ? { employmentStatus: input.employmentStatus }
          : {}),
        ...(input.joiningDate !== undefined
          ? { joiningDate: input.joiningDate ? new Date(input.joiningDate) : null }
          : {}),
        ...(input.leavingDate !== undefined
          ? { leavingDate: input.leavingDate ? new Date(input.leavingDate) : null }
          : {}),
        ...(input.managerId !== undefined ? { managerId: input.managerId || null } : {}),
        ...(input.phone !== undefined ? { phone: input.phone || null } : {}),
        ...(input.emergencyContact !== undefined
          ? { emergencyContact: input.emergencyContact || null }
          : {}),
        ...(input.notes !== undefined ? { notes: input.notes || null } : {}),
      },
    })
    .then(() => getStaff(id));
}

/* ---------- attendance ---------- */

function minutesBetween(a: Date, b: Date): number {
  return Math.max(0, Math.round((b.getTime() - a.getTime()) / 60000));
}

async function loadWorkSchedule(): Promise<{
  start: number;
  end: number;
  timeZone: string;
}> {
  try {
    const [startRaw, endRaw, tzRaw] = await Promise.all([
      getSetting(WORK_START_SETTING_KEY),
      getSetting(WORK_END_SETTING_KEY),
      getSetting(TIMEZONE_SETTING_KEY),
    ]);
    const { start, end } = resolveWorkSchedule(startRaw, endRaw);
    return { start, end, timeZone: resolveTimezone(tzRaw) };
  } catch {
    const { start, end } = resolveWorkSchedule(null, null);
    return { start, end, timeZone: resolveTimezone(null) };
  }
}

/**
 * Who may see which rows.
 * Holders of `{domain}.manage` (or no scope → trusted internal) see everyone;
 * otherwise only rows linked to the caller's staff profile.
 */
export type RecordScope = {
  userId: string;
  canViewAll: boolean;
} | null;

function staffOwnerClause(scope: RecordScope): object | undefined {
  if (!scope || scope.canViewAll) return undefined;
  return { staff: { userId: scope.userId } };
}

export async function listAttendance(
  query: ListAttendanceQuery,
  scope?: RecordScope,
): Promise<Paged<AttendanceListItem>> {
  const scopeClause = staffOwnerClause(scope ?? null);
  const where: Prisma.AttendanceWhereInput = {
    ...(query.staffId ? { staffId: query.staffId } : {}),
    ...(query.status ? { status: query.status } : {}),
    ...(query.from || query.to
      ? {
          date: {
            ...(query.from ? { gte: new Date(query.from) } : {}),
            ...(query.to ? { lte: new Date(query.to) } : {}),
          },
        }
      : {}),
    ...(scopeClause ? { AND: [scopeClause] } : {}),
  };

  const orderBy: Prisma.AttendanceOrderByWithRelationInput =
    query.sort === "status" ? { status: query.dir } : { date: query.dir };

  const [total, items] = await Promise.all([
    prisma.attendance.count({ where }),
    prisma.attendance.findMany({
      where,
      select: attendanceListSelect,
      orderBy,
      skip: (query.page - 1) * query.limit,
      take: query.limit,
    }),
  ]);

  return {
    items,
    total,
    page: query.page,
    limit: query.limit,
    pageCount: Math.max(1, Math.ceil(total / query.limit)),
  };
}

export async function markAttendance(input: CreateAttendanceInput): Promise<AttendanceListItem> {
  const staff = await prisma.staff.findUnique({
    where: { id: input.staffId },
    select: { id: true },
  });
  if (!staff) throw new ValidationError("Staff member not found");

  const date = new Date(input.date);
  const checkIn = input.checkIn ? new Date(input.checkIn) : null;
  const checkOut = input.checkOut ? new Date(input.checkOut) : null;

  let workMinutes: number | null = null;
  if (checkIn && checkOut) {
    workMinutes = minutesBetween(checkIn, checkOut);
  }

  const schedule = await loadWorkSchedule();
  const lateMinutes = computeLateMinutes(checkIn, schedule.start, schedule.timeZone);
  const earlyLeaveMinutes = computeEarlyLeaveMinutes(checkOut, schedule.end, schedule.timeZone);
  const status =
    input.status ?? deriveAttendanceStatus(lateMinutes, earlyLeaveMinutes, "present");

  const data: Prisma.AttendanceUncheckedCreateInput = {
    staffId: input.staffId,
    date,
    checkIn,
    checkOut,
    status,
    workMinutes,
    lateMinutes,
    earlyLeaveMinutes,
    notes: input.notes,
  };

  const existing = await prisma.attendance.findUnique({
    where: { staffId_date: { staffId: input.staffId, date } },
    select: { id: true },
  });

  const attendance = existing
    ? await prisma.attendance.update({ where: { id: existing.id }, data })
    : await prisma.attendance.create({ data });

  return (await prisma.attendance.findUnique({
    where: { id: attendance.id },
    select: attendanceListSelect,
  }))!;
}

export async function correctAttendance(
  id: string,
  input: CorrectAttendanceInput,
  actor: StaffActor,
): Promise<AttendanceListItem> {
  const existing = await prisma.attendance.findUnique({ where: { id } });
  if (!existing) throw new NotFoundError("Attendance record not found");

  const checkIn =
    input.checkIn !== undefined
      ? input.checkIn === null
        ? null
        : new Date(input.checkIn)
      : existing.checkIn;
  const checkOut =
    input.checkOut !== undefined
      ? input.checkOut === null
        ? null
        : new Date(input.checkOut)
      : existing.checkOut;

  if (checkIn && checkOut && checkIn > checkOut) {
    throw new ValidationError("checkOut must be after checkIn");
  }

  let workMinutes: number | null = null;
  if (checkIn && checkOut) {
    workMinutes = minutesBetween(checkIn, checkOut);
  }

  const schedule = await loadWorkSchedule();
  const lateMinutes = computeLateMinutes(checkIn, schedule.start, schedule.timeZone);
  const earlyLeaveMinutes = computeEarlyLeaveMinutes(checkOut, schedule.end, schedule.timeZone);

  await prisma.attendance.update({
    where: { id },
    data: {
      checkIn,
      checkOut,
      status: input.status ?? "corrected",
      workMinutes,
      lateMinutes,
      earlyLeaveMinutes,
      notes: input.notes !== undefined ? input.notes : existing.notes,
      correctedById: actor.id,
      correctionReason: input.reason,
    },
  });

  await recordAudit({
    userId: actor.id,
    action: "attendance.corrected",
    entityType: "attendance",
    entityId: id,
    before: {
      checkIn: existing.checkIn,
      checkOut: existing.checkOut,
      status: existing.status,
    },
    after: { checkIn, checkOut, status: input.status ?? "corrected", reason: input.reason },
  });

  return (await prisma.attendance.findUnique({
    where: { id },
    select: attendanceListSelect,
  }))!;
}

export type { MyAttendanceToday };

function toDateOnly(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

async function requireStaffForUser(userId: string) {
  const staff = await prisma.staff.findUnique({
    where: { userId },
    select: {
      id: true,
      firstName: true,
      lastName: true,
      employmentStatus: true,
    },
  });
  if (!staff) {
    throw new ValidationError("No staff profile is linked to your account");
  }
  if (staff.employmentStatus !== "active") {
    throw new ValidationError("Only active staff can record attendance");
  }
  return staff;
}

function toMyAttendance(
  staff: { id: string; firstName: string; lastName: string | null },
  dateOnly: string,
  row: {
    checkIn: Date | null;
    checkOut: Date | null;
    status: string;
    workMinutes: number | null;
    lateMinutes?: number | null;
    earlyLeaveMinutes?: number | null;
  } | null,
): MyAttendanceToday {
  const checkIn = row?.checkIn?.toISOString() ?? null;
  const checkOut = row?.checkOut?.toISOString() ?? null;
  return {
    hasStaffProfile: true,
    staffId: staff.id,
    staffName: formatStaffName(staff.firstName, staff.lastName),
    date: dateOnly,
    checkIn,
    checkOut,
    status: row?.status ?? null,
    workMinutes: row?.workMinutes ?? null,
    lateMinutes: row?.lateMinutes ?? null,
    earlyLeaveMinutes: row?.earlyLeaveMinutes ?? null,
    canCheckIn: Boolean(staff) && !checkIn,
    canCheckOut: Boolean(checkIn) && !checkOut,
    isComplete: Boolean(checkIn && checkOut),
  };
}

function formatStaffName(firstName: string, lastName?: string | null): string {
  return [firstName, lastName].filter(Boolean).join(" ");
}

/** Today's punch-clock status for the signed-in user (self only). */
export async function getMyAttendanceToday(userId: string): Promise<MyAttendanceToday> {
  const dateOnly = toDateOnly(new Date());
  const staff = await prisma.staff.findUnique({
    where: { userId },
    select: { id: true, firstName: true, lastName: true, employmentStatus: true },
  });
  if (!staff) {
    return {
      hasStaffProfile: false,
      staffId: null,
      staffName: null,
      date: dateOnly,
      checkIn: null,
      checkOut: null,
      status: null,
      workMinutes: null,
      lateMinutes: null,
      earlyLeaveMinutes: null,
      canCheckIn: false,
      canCheckOut: false,
      isComplete: false,
    };
  }

  const date = new Date(dateOnly);
  const row = await prisma.attendance.findUnique({
    where: { staffId_date: { staffId: staff.id, date } },
    select: {
      checkIn: true,
      checkOut: true,
      status: true,
      workMinutes: true,
      lateMinutes: true,
      earlyLeaveMinutes: true,
    },
  });

  const active = staff.employmentStatus === "active";
  const result = toMyAttendance(staff, dateOnly, row);
  if (!active) {
    result.canCheckIn = false;
    result.canCheckOut = false;
  }
  return result;
}

/** Employee self check-in for today. Idempotent-ish: conflicts if already checked in. */
export async function selfCheckIn(
  userId: string,
  input?: SelfAttendanceActionInput,
): Promise<MyAttendanceToday> {
  const staff = await requireStaffForUser(userId);
  const dateOnly = toDateOnly(new Date());
  const date = new Date(dateOnly);
  const now = new Date();

  const existing = await prisma.attendance.findUnique({
    where: { staffId_date: { staffId: staff.id, date } },
    select: { id: true, checkIn: true, checkOut: true },
  });

  if (existing?.checkIn) {
    throw new ConflictError("Already checked in for today");
  }

  const schedule = await loadWorkSchedule();
  const lateMinutes = computeLateMinutes(now, schedule.start, schedule.timeZone);
  const status = deriveAttendanceStatus(lateMinutes, null, "present");

  if (existing) {
    await prisma.attendance.update({
      where: { id: existing.id },
      data: {
        checkIn: now,
        status,
        lateMinutes,
        earlyLeaveMinutes: null,
        workMinutes: null,
        ...(input?.notes !== undefined ? { notes: input.notes } : {}),
      },
    });
  } else {
    try {
      await prisma.attendance.create({
        data: {
          staffId: staff.id,
          date,
          checkIn: now,
          status,
          lateMinutes,
          earlyLeaveMinutes: null,
          notes: input?.notes,
        },
      });
    } catch (error) {
      // Unique(staffId, date) race — another request already created the row.
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2002"
      ) {
        throw new ConflictError("Already checked in for today");
      }
      throw error;
    }
  }

  return getMyAttendanceToday(userId);
}

/** Employee self check-out for today. Requires a prior check-in. */
export async function selfCheckOut(
  userId: string,
  input?: SelfAttendanceActionInput,
): Promise<MyAttendanceToday> {
  const staff = await requireStaffForUser(userId);
  const dateOnly = toDateOnly(new Date());
  const date = new Date(dateOnly);
  const now = new Date();

  const existing = await prisma.attendance.findUnique({
    where: { staffId_date: { staffId: staff.id, date } },
    select: { id: true, checkIn: true, checkOut: true, notes: true, status: true },
  });

  if (!existing?.checkIn) {
    throw new ConflictError("Check in before checking out");
  }
  if (existing.checkOut) {
    throw new ConflictError("Already checked out for today");
  }

  const workMinutes = minutesBetween(existing.checkIn, now);
  const schedule = await loadWorkSchedule();
  const lateMinutes = computeLateMinutes(existing.checkIn, schedule.start, schedule.timeZone);
  const earlyLeaveMinutes = computeEarlyLeaveMinutes(now, schedule.end, schedule.timeZone);
  const status =
    existing.status === "corrected"
      ? "corrected"
      : deriveAttendanceStatus(lateMinutes, earlyLeaveMinutes, "present");

  await prisma.attendance.update({
    where: { id: existing.id },
    data: {
      checkOut: now,
      workMinutes,
      lateMinutes,
      earlyLeaveMinutes,
      status,
      ...(input?.notes !== undefined
        ? { notes: input.notes }
        : {}),
    },
  });

  return getMyAttendanceToday(userId);
}

/* ---------- leave types ---------- */

export async function listLeaveTypes() {
  return prisma.leaveType.findMany({
    orderBy: { name: "asc" },
    include: { _count: { select: { requests: true } } },
  });
}

export async function createLeaveType(input: CreateLeaveTypeInput) {
  const existing = await prisma.leaveType.findUnique({
    where: { name: input.name },
    select: { id: true },
  });
  if (existing) throw new ValidationError("A leave type with this name already exists");
  return prisma.leaveType.create({
    data: {
      name: input.name,
      payType: input.payType ?? "paid",
      defaultDays: input.defaultDays ?? null,
      isActive: input.isActive ?? true,
    },
  });
}

export async function updateLeaveType(id: string, input: UpdateLeaveTypeInput) {
  const existing = await prisma.leaveType.findUnique({ where: { id } });
  if (!existing) throw new NotFoundError("Leave type not found");
  if (input.name && input.name !== existing.name) {
    const dup = await prisma.leaveType.findUnique({
      where: { name: input.name },
      select: { id: true },
    });
    if (dup) throw new ValidationError("A leave type with this name already exists");
  }
  return prisma.leaveType.update({
    where: { id },
    data: {
      ...(input.name !== undefined ? { name: input.name } : {}),
      ...(input.payType !== undefined ? { payType: input.payType } : {}),
      ...(input.defaultDays !== undefined ? { defaultDays: input.defaultDays } : {}),
      ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
    },
  });
}

/* ---------- leave requests ---------- */

/** @see RecordScope */
export type LeaveScope = RecordScope;

function leaveWhereForScope(scope: LeaveScope): Prisma.LeaveRequestWhereInput | undefined {
  if (!scope || scope.canViewAll) return undefined;
  return { staff: { userId: scope.userId } };
}

export async function listLeaveRequests(
  query: ListLeaveQuery,
  scope?: LeaveScope,
): Promise<Paged<LeaveListItem>> {
  const scopeClause = leaveWhereForScope(scope ?? null);
  const where: Prisma.LeaveRequestWhereInput = {
    ...(query.staffId ? { staffId: query.staffId } : {}),
    ...(query.status ? { status: query.status } : {}),
    ...(query.leaveTypeId ? { leaveTypeId: query.leaveTypeId } : {}),
    ...(query.from || query.to
      ? {
          startDate: {
            ...(query.from ? { gte: new Date(query.from) } : {}),
            ...(query.to ? { lte: new Date(query.to) } : {}),
          },
        }
      : {}),
    ...(scopeClause ? { AND: [scopeClause] } : {}),
  };

  const orderBy: Prisma.LeaveRequestOrderByWithRelationInput =
    query.sort === "status"
      ? { status: query.dir }
      : query.sort === "createdAt"
        ? { createdAt: query.dir }
        : { startDate: query.dir };

  const [total, items] = await Promise.all([
    prisma.leaveRequest.count({ where }),
    prisma.leaveRequest.findMany({
      where,
      select: leaveListSelect,
      orderBy,
      skip: (query.page - 1) * query.limit,
      take: query.limit,
    }),
  ]);

  return {
    items,
    total,
    page: query.page,
    limit: query.limit,
    pageCount: Math.max(1, Math.ceil(total / query.limit)),
  };
}

export async function getLeaveRequest(id: string, scope?: LeaveScope) {
  const request = await prisma.leaveRequest.findUnique({
    where: { id },
    include: {
      staff: {
        select: {
          id: true,
          firstName: true,
          lastName: true,
          employeeNumber: true,
          userId: true,
        },
      },
      leaveType: { select: { id: true, name: true, payType: true } },
      decidedBy: { select: userSelect },
    },
  });
  if (!request) throw new NotFoundError("Leave request not found");
  if (scope && !scope.canViewAll && request.staff.userId !== scope.userId) {
    throw new NotFoundError("Leave request not found");
  }
  return request;
}

export async function createLeaveRequest(
  input: CreateLeaveRequestInput,
  scope?: LeaveScope,
): Promise<LeaveListItem> {
  let staffId = input.staffId;
  if (scope && !scope.canViewAll) {
    const own = await prisma.staff.findUnique({
      where: { userId: scope.userId },
      select: { id: true },
    });
    if (!own) throw new ForbiddenError("No staff profile is linked to your account");
    if (input.staffId !== own.id) {
      throw new ForbiddenError("You can only request leave for yourself");
    }
    staffId = own.id;
  }

  const staff = await prisma.staff.findUnique({
    where: { id: staffId },
    select: { id: true },
  });
  if (!staff) throw new ValidationError("Staff member not found");
  const leaveType = await prisma.leaveType.findFirst({
    where: { id: input.leaveTypeId, isActive: true },
    select: { id: true },
  });
  if (!leaveType) throw new ValidationError("Leave type not found or inactive");

  const created = await prisma.leaveRequest.create({
    data: {
      staffId,
      leaveTypeId: input.leaveTypeId,
      startDate: new Date(input.startDate),
      endDate: new Date(input.endDate),
      reason: input.reason,
      status: "pending",
    },
  });

  // Best-effort: notify active users whose roles grant leave.manage.
  try {
    const managers = await prisma.user.findMany({
      where: {
        isActive: true,
        roles: { some: { role: { permissions: { some: { permission: { code: "leave.manage" } } } } } },
      },
      select: { id: true },
    });
    await notifyMany(
      managers.map((m) => m.id),
      {
        type: "leave.requested",
        title: "New leave request awaiting approval",
        body: `${input.startDate} → ${input.endDate}`,
        link: "/leave",
        entityType: "leave_request",
        entityId: created.id,
      },
    );
  } catch {
    // notification failure must not block request creation
  }

  return (await prisma.leaveRequest.findUnique({
    where: { id: created.id },
    select: leaveListSelect,
  }))!;
}

export async function decideLeave(
  id: string,
  input: DecideLeaveInput,
  actor: StaffActor,
  scope?: LeaveScope,
): Promise<LeaveListItem> {
  const request = await getLeaveRequest(id, scope);
  if (!isLeaveStatus(request.status)) {
    throw new ValidationError("Invalid current leave status");
  }
  if (!canTransitionLeave(request.status, input.status)) {
    throw new ValidationError(
      `Cannot transition leave from "${request.status}" to "${input.status}"`,
    );
  }

  const raw = await prisma.leaveRequest.findUnique({
    where: { id },
    select: { staff: { select: { userId: true } } },
  });
  const employeeUserId = raw?.staff?.userId;

  await prisma.leaveRequest.update({
    where: { id },
    data: {
      status: input.status,
      decidedById: actor.id,
      decidedAt: new Date(),
      decisionNotes: input.decisionNotes,
    },
  });

  if (employeeUserId && employeeUserId !== actor.id) {
    await notify({
      userId: employeeUserId,
      type: input.status === "approved" ? "leave.approved" : "leave.rejected",
      title: `Leave request ${input.status}`,
      body: input.decisionNotes ?? undefined,
      link: "/leave",
      entityType: "leave_request",
      entityId: id,
    });
  }

  await recordAudit({
    userId: actor.id,
    action: input.status === "approved" ? "leave.approved" : "leave.rejected",
    entityType: "leave_request",
    entityId: id,
    before: { status: request.status },
    after: { status: input.status, notes: input.decisionNotes ?? null },
  });

  return (await prisma.leaveRequest.findUnique({
    where: { id },
    select: leaveListSelect,
  }))!;
}

export async function cancelLeave(
  id: string,
  input: CancelLeaveInput,
  actor: StaffActor,
  scope?: LeaveScope,
): Promise<LeaveListItem> {
  const request = await getLeaveRequest(id, scope);
  if (!isLeaveStatus(request.status)) {
    throw new ValidationError("Invalid current leave status");
  }
  if (!canTransitionLeave(request.status, "cancelled")) {
    throw new ValidationError(
      `Cannot cancel a leave request in status "${request.status}"`,
    );
  }

  await prisma.leaveRequest.update({
    where: { id },
    data: {
      status: "cancelled",
      cancelledAt: new Date(),
      decidedById: actor.id,
      decidedAt: new Date(),
      decisionNotes: input.reason ?? request.decisionNotes,
    },
  });

  return (await prisma.leaveRequest.findUnique({
    where: { id },
    select: leaveListSelect,
  }))!;
}

/* ---------- dashboard ---------- */

export async function countPendingLeaveRequests(): Promise<number> {
  return prisma.leaveRequest.count({ where: { status: "pending" } });
}

export async function countActiveStaff(): Promise<number> {
  return prisma.staff.count({ where: { employmentStatus: "active" } });
}
