import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import {
  ATTENDANCE_STATUS_LABELS,
  EMPLOYMENT_STATUS_LABELS,
  LEAVE_STATUS_LABELS,
  type AttendanceStatus,
  type EmploymentStatus,
  type LeaveStatus,
} from "@/lib/staff/constants";

const employmentTone: Record<EmploymentStatus, string> = {
  active:
    "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950 dark:text-emerald-300",
  inactive:
    "border-zinc-200 bg-zinc-50 text-zinc-600 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300",
  resigned:
    "border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-300",
  suspended:
    "border-red-200 bg-red-50 text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-300",
};

const attendanceTone: Record<AttendanceStatus, string> = {
  present:
    "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950 dark:text-emerald-300",
  late: "border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-300",
  early_leave:
    "border-sky-200 bg-sky-50 text-sky-700 dark:border-sky-900 dark:bg-sky-950 dark:text-sky-300",
  missing:
    "border-red-200 bg-red-50 text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-300",
  corrected:
    "border-violet-200 bg-violet-50 text-violet-700 dark:border-violet-900 dark:bg-violet-950 dark:text-violet-300",
};

const leaveTone: Record<LeaveStatus, string> = {
  pending:
    "border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-300",
  approved:
    "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950 dark:text-emerald-300",
  rejected:
    "border-red-200 bg-red-50 text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-300",
  cancelled:
    "border-zinc-200 bg-zinc-50 text-zinc-600 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300",
};

export function EmploymentStatusBadge({ status }: { status: string }) {
  const known = status in EMPLOYMENT_STATUS_LABELS;
  const key = known ? (status as EmploymentStatus) : "inactive";
  return (
    <Badge variant="outline" className={cn(employmentTone[key])}>
      {known ? EMPLOYMENT_STATUS_LABELS[key] : status}
    </Badge>
  );
}

export function AttendanceStatusBadge({ status }: { status: string }) {
  const known = status in ATTENDANCE_STATUS_LABELS;
  const key = known ? (status as AttendanceStatus) : "missing";
  return (
    <Badge variant="outline" className={cn(attendanceTone[key])}>
      {known ? ATTENDANCE_STATUS_LABELS[key] : status}
    </Badge>
  );
}

export function LeaveStatusBadge({ status }: { status: string }) {
  const known = status in LEAVE_STATUS_LABELS;
  const key = known ? (status as LeaveStatus) : "pending";
  return (
    <Badge variant="outline" className={cn(leaveTone[key])}>
      {known ? LEAVE_STATUS_LABELS[key] : status}
    </Badge>
  );
}

export function formatStaffDate(value: string | Date | null | undefined): string {
  if (!value) return "—";
  const d = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
}

export function formatStaffTime(value: string | Date | null | undefined): string {
  if (!value) return "—";
  const d = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
}

export function formatStaffName(
  firstName: string,
  lastName?: string | null,
): string {
  return [firstName, lastName].filter(Boolean).join(" ");
}
