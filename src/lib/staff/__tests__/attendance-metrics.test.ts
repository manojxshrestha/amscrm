import { describe, expect, it } from "vitest";

import {
  DEFAULT_TIMEZONE,
  DEFAULT_WORK_END,
  DEFAULT_WORK_START,
  computeEarlyLeaveMinutes,
  computeLateMinutes,
  deriveAttendanceStatus,
  minutesOfDayInTz,
  parseHmToMinutes,
  resolveTimezone,
  resolveWorkSchedule,
} from "@/lib/staff/attendance-metrics";

describe("attendance metrics", () => {
  it("parses HH:MM to minutes", () => {
    expect(parseHmToMinutes("09:00")).toBe(540);
    expect(parseHmToMinutes("17:30")).toBe(1050);
    expect(parseHmToMinutes("9:05")).toBe(545);
  });

  it("rejects invalid HH:MM values", () => {
    expect(parseHmToMinutes("24:00")).toBeNull();
    expect(parseHmToMinutes("09:60")).toBeNull();
    expect(parseHmToMinutes("")).toBeNull();
    expect(parseHmToMinutes(null)).toBeNull();
    expect(parseHmToMinutes(900)).toBeNull();
  });

  it("falls back to documented defaults when settings are unset", () => {
    expect(resolveWorkSchedule(null, undefined)).toEqual({
      start: parseHmToMinutes(DEFAULT_WORK_START),
      end: parseHmToMinutes(DEFAULT_WORK_END),
    });
    expect(resolveWorkSchedule("bad", "bad").start).toBe(parseHmToMinutes(DEFAULT_WORK_START));
  });

  it("uses configured values when valid", () => {
    expect(resolveWorkSchedule("08:30", "16:30")).toEqual({ start: 510, end: 990 });
  });

  it("resolves timezone with Cyprus default", () => {
    expect(resolveTimezone(null)).toBe(DEFAULT_TIMEZONE);
    expect(resolveTimezone("Europe/Nicosia")).toBe("Europe/Nicosia");
    expect(resolveTimezone("Not/AZone")).toBe(DEFAULT_TIMEZONE);
  });

  it("reads wall-clock minutes in the configured timezone", () => {
    // 2026-09-23T07:15:00Z = 10:15 Europe/Nicosia (UTC+3 in September)
    const instant = new Date("2026-09-23T07:15:00.000Z");
    expect(minutesOfDayInTz(instant, "Europe/Nicosia")).toBe(10 * 60 + 15);
    expect(minutesOfDayInTz(instant, "UTC")).toBe(7 * 60 + 15);
  });

  it("computes late minutes after work start in Cyprus timezone", () => {
    // 10:15 Nicosia vs 09:00 start → 75 late (not affected by UTC offset)
    const checkIn = new Date("2026-09-23T07:15:00.000Z");
    expect(computeLateMinutes(checkIn, 540, "Europe/Nicosia")).toBe(75);
    expect(computeLateMinutes(checkIn, 540, "UTC")).toBe(0); // 07:15 UTC is before 09:00 UTC
  });

  it("returns 0 late when on time or early", () => {
    // 09:00 Nicosia = 06:00 UTC in September (UTC+3)
    const onTime = new Date("2026-09-23T06:00:00.000Z");
    const early = new Date("2026-09-23T05:30:00.000Z");
    expect(computeLateMinutes(onTime, 540, "Europe/Nicosia")).toBe(0);
    expect(computeLateMinutes(early, 540, "Europe/Nicosia")).toBe(0);
  });

  it("returns null late when no check-in", () => {
    expect(computeLateMinutes(null, 540)).toBeNull();
    expect(computeLateMinutes(undefined, 540)).toBeNull();
  });

  it("computes early leave minutes before work end", () => {
    // 16:00 Nicosia = 13:00 UTC; end 17:00 → 60 early
    const out = new Date("2026-09-23T13:00:00.000Z");
    expect(computeEarlyLeaveMinutes(out, 1020, "Europe/Nicosia")).toBe(60);
  });

  it("returns 0 early when leaving at or after work end", () => {
    const onTime = new Date("2026-09-23T14:00:00.000Z"); // 17:00 Nicosia
    const lateOut = new Date("2026-09-23T15:00:00.000Z"); // 18:00 Nicosia
    expect(computeEarlyLeaveMinutes(onTime, 1020, "Europe/Nicosia")).toBe(0);
    expect(computeEarlyLeaveMinutes(lateOut, 1020, "Europe/Nicosia")).toBe(0);
  });

  it("returns null early when no check-out", () => {
    expect(computeEarlyLeaveMinutes(null, 1020)).toBeNull();
  });

  it("derives status: late beats early_leave", () => {
    expect(deriveAttendanceStatus(10, 30)).toBe("late");
    expect(deriveAttendanceStatus(0, 30)).toBe("early_leave");
    expect(deriveAttendanceStatus(0, 0)).toBe("present");
    expect(deriveAttendanceStatus(null, null, "corrected")).toBe("corrected");
  });
});
