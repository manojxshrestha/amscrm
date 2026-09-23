import { z } from "zod";

import {
  ATTENDANCE_STATUSES,
  EMPLOYMENT_STATUSES,
  LEAVE_PAY_TYPES,
  LEAVE_STATUSES,
} from "@/lib/staff/constants";

function optionalText(max: number) {
  return z
    .string()
    .max(max)
    .optional()
    .transform((v) => (v === "" || v === undefined ? undefined : v));
}

const dateOnly = z.iso.date();

/* ---------- departments ---------- */

export const createDepartmentSchema = z.object({
  name: z.string().min(1).max(100),
  description: optionalText(500),
  isActive: z.boolean().optional(),
});

export const updateDepartmentSchema = createDepartmentSchema.partial();

/* ---------- staff ---------- */

export const createStaffSchema = z.object({
  userId: z.string().min(1),
  employeeNumber: optionalText(50),
  firstName: z.string().min(1).max(100),
  lastName: optionalText(100),
  departmentId: optionalText(64),
  position: optionalText(100),
  employmentStatus: z.enum(EMPLOYMENT_STATUSES).optional(),
  joiningDate: z.iso.date().optional(),
  leavingDate: z.iso.date().optional(),
  managerId: optionalText(64),
  phone: optionalText(50),
  emergencyContact: optionalText(200),
  notes: optionalText(2000),
});

export const updateStaffSchema = createStaffSchema
  .omit({ userId: true })
  .partial();

/* ---------- attendance ---------- */

export const createAttendanceSchema = z
  .object({
    staffId: z.string().min(1),
    date: dateOnly,
    checkIn: z.iso.datetime().optional(),
    checkOut: z.iso.datetime().optional(),
    status: z.enum(ATTENDANCE_STATUSES).optional(),
    notes: optionalText(500),
  })
  .refine(
    (d) => !d.checkIn || !d.checkOut || new Date(d.checkIn) <= new Date(d.checkOut),
    { message: "checkOut must be after checkIn", path: ["checkOut"] },
  );

export const correctAttendanceSchema = z.object({
  checkIn: z.iso.datetime().nullable().optional(),
  checkOut: z.iso.datetime().nullable().optional(),
  status: z.enum(ATTENDANCE_STATUSES).optional(),
  notes: optionalText(500),
  reason: z.string().min(1).max(500),
});

/** Self check-in / check-out (employee punch clock). Optional note only. */
export const selfAttendanceActionSchema = z.object({
  notes: optionalText(500),
});

/** Today's punch-clock payload returned by GET /api/attendance/me (serializable). */
export type MyAttendanceToday = {
  hasStaffProfile: boolean;
  staffId: string | null;
  staffName: string | null;
  /** Local calendar date YYYY-MM-DD */
  date: string;
  checkIn: string | null;
  checkOut: string | null;
  status: string | null;
  workMinutes: number | null;
  lateMinutes: number | null;
  earlyLeaveMinutes: number | null;
  canCheckIn: boolean;
  canCheckOut: boolean;
  isComplete: boolean;
};

export const listAttendanceQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  staffId: z.string().optional(),
  from: dateOnly.optional(),
  to: dateOnly.optional(),
  status: z.enum(ATTENDANCE_STATUSES).optional(),
  sort: z.enum(["date", "status"]).default("date"),
  dir: z.enum(["asc", "desc"]).default("desc"),
});

/* ---------- leave ---------- */

export const createLeaveTypeSchema = z.object({
  name: z.string().min(1).max(100),
  payType: z.enum(LEAVE_PAY_TYPES).optional(),
  defaultDays: z.coerce.number().int().min(0).max(365).nullable().optional(),
  isActive: z.boolean().optional(),
});

export const updateLeaveTypeSchema = createLeaveTypeSchema.partial();

export const createLeaveRequestSchema = z
  .object({
    staffId: z.string().min(1),
    leaveTypeId: z.string().min(1),
    startDate: dateOnly,
    endDate: dateOnly,
    reason: optionalText(1000),
  })
  .refine((d) => new Date(d.startDate) <= new Date(d.endDate), {
    message: "endDate must be on or after startDate",
    path: ["endDate"],
  });

export const decideLeaveSchema = z.object({
  status: z.enum(["approved", "rejected"]),
  decisionNotes: optionalText(1000),
});

export const cancelLeaveSchema = z.object({
  reason: optionalText(1000),
});

export const listLeaveQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  staffId: z.string().optional(),
  status: z.enum(LEAVE_STATUSES).optional(),
  leaveTypeId: z.string().optional(),
  from: dateOnly.optional(),
  to: dateOnly.optional(),
  sort: z.enum(["startDate", "status", "createdAt"]).default("startDate"),
  dir: z.enum(["asc", "desc"]).default("desc"),
});

/* ---------- list staff ---------- */

export const listStaffQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().max(200).optional(),
  departmentId: z.string().optional(),
  employmentStatus: z.enum(EMPLOYMENT_STATUSES).optional(),
  sort: z.enum(["name", "joined", "createdAt"]).default("createdAt"),
  dir: z.enum(["asc", "desc"]).default("desc"),
});

export type CreateDepartmentInput = z.infer<typeof createDepartmentSchema>;
export type UpdateDepartmentInput = z.infer<typeof updateDepartmentSchema>;
export type CreateStaffInput = z.infer<typeof createStaffSchema>;
export type UpdateStaffInput = z.infer<typeof updateStaffSchema>;
export type CreateAttendanceInput = z.infer<typeof createAttendanceSchema>;
export type CorrectAttendanceInput = z.infer<typeof correctAttendanceSchema>;
export type SelfAttendanceActionInput = z.infer<typeof selfAttendanceActionSchema>;
export type ListAttendanceQuery = z.infer<typeof listAttendanceQuerySchema>;
export type CreateLeaveTypeInput = z.infer<typeof createLeaveTypeSchema>;
export type UpdateLeaveTypeInput = z.infer<typeof updateLeaveTypeSchema>;
export type CreateLeaveRequestInput = z.infer<typeof createLeaveRequestSchema>;
export type DecideLeaveInput = z.infer<typeof decideLeaveSchema>;
export type CancelLeaveInput = z.infer<typeof cancelLeaveSchema>;
export type ListLeaveQuery = z.infer<typeof listLeaveQuerySchema>;
export type ListStaffQuery = z.infer<typeof listStaffQuerySchema>;
