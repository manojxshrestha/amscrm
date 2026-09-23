import type { AttendanceStatus } from "@/lib/staff/constants";

/**
 * Work-window keys for SystemSetting (admin-configurable).
 * Defaults are assumptions until AMS Box confirms them —
 * override via settings `attendance.work_start` / `attendance.work_end` ("HH:MM")
 * and `attendance.timezone` (IANA name, default Europe/Nicosia).
 */
export const WORK_START_SETTING_KEY = "attendance.work_start";
export const WORK_END_SETTING_KEY = "attendance.work_end";
export const TIMEZONE_SETTING_KEY = "attendance.timezone";
export const DEFAULT_WORK_START = "09:00";
export const DEFAULT_WORK_END = "17:00";
/** AMS Box is Cyprus-based; documented default until confirmed. */
export const DEFAULT_TIMEZONE = "Europe/Nicosia";

const HM_RE = /^([01]?\d|2[0-3]):([0-5]\d)$/;

/** Parse "HH:MM" → minutes from local midnight, or null if invalid. */
export function parseHmToMinutes(value: unknown): number | null {
  if (typeof value !== "string") return null;
  const m = HM_RE.exec(value.trim());
  if (!m) return null;
  return Number(m[1]) * 60 + Number(m[2]);
}

/** Resolve work start/end minutes with documented defaults when unset/invalid. */
export function resolveWorkSchedule(
  startValue: unknown,
  endValue: unknown,
): { start: number; end: number } {
  const start = parseHmToMinutes(startValue) ?? parseHmToMinutes(DEFAULT_WORK_START)!;
  const end = parseHmToMinutes(endValue) ?? parseHmToMinutes(DEFAULT_WORK_END)!;
  return { start, end };
}

/** Resolve IANA timezone, falling back to Cyprus default when unset/invalid. */
export function resolveTimezone(value: unknown): string {
  if (typeof value !== "string" || value.trim() === "") return DEFAULT_TIMEZONE;
  try {
    new Intl.DateTimeFormat("en-GB", { timeZone: value.trim() }).format(new Date());
    return value.trim();
  } catch {
    return DEFAULT_TIMEZONE;
  }
}

/** Minutes from local midnight of `timeZone` for the given instant. */
export function minutesOfDayInTz(at: Date, timeZone: string): number {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(at);
  const hour = Number(parts.find((p) => p.type === "hour")?.value ?? "0");
  const minute = Number(parts.find((p) => p.type === "minute")?.value ?? "0");
  if (!Number.isFinite(hour) || !Number.isFinite(minute)) return 0;
  return hour * 60 + minute;
}

/** Minutes after work start (0 if on time/early or no check-in). */
export function computeLateMinutes(
  checkIn: Date | null | undefined,
  workStartMinutes: number,
  timeZone: string = DEFAULT_TIMEZONE,
): number | null {
  if (!checkIn) return null;
  const diff = minutesOfDayInTz(checkIn, timeZone) - workStartMinutes;
  return Math.max(0, diff);
}

/** Minutes before work end (0 if on time/late-out or no check-out). */
export function computeEarlyLeaveMinutes(
  checkOut: Date | null | undefined,
  workEndMinutes: number,
  timeZone: string = DEFAULT_TIMEZONE,
): number | null {
  if (!checkOut) return null;
  const diff = workEndMinutes - minutesOfDayInTz(checkOut, timeZone);
  return Math.max(0, diff);
}

/**
 * Default status when the caller does not pass an explicit one:
 * late wins over early_leave; both zero → fallback (usually "present").
 */
export function deriveAttendanceStatus(
  lateMinutes: number | null,
  earlyLeaveMinutes: number | null,
  fallback: AttendanceStatus = "present",
): AttendanceStatus {
  if (lateMinutes != null && lateMinutes > 0) return "late";
  if (earlyLeaveMinutes != null && earlyLeaveMinutes > 0) return "early_leave";
  return fallback;
}
