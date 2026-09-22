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
  active: "border-emerald-200 bg-emerald-50 text-emerald-700",
  inactive: "border-zinc-200 bg-zinc-50 text-zinc-600",
  resigned: "border-amber-200 bg-amber-50 text-amber-700",
  suspended: "border-red-200 bg-red-50 text-red-700",
};

const attendanceTone: Record<AttendanceStatus, string> = {
  present: "border-emerald-200 bg-emerald-50 text-emerald-700",
  late: "border-amber-200 bg-amber-50 text-amber-700",
  early_leave: "border-sky-200 bg-sky-50 text-sky-700",
  missing: "border-red-200 bg-red-50 text-red-700",
  corrected: "border-violet-200 bg-violet-50 text-violet-700",
};

const leaveTone: Record<LeaveStatus, string> = {
  pending: "border-amber-200 bg-amber-50 text-amber-700",
  approved: "border-emerald-200 bg-emerald-50 text-emerald-700",
  rejected: "border-red-200 bg-red-50 text-red-700",
  cancelled: "border-zinc-200 bg-zinc-50 text-zinc-600",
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
