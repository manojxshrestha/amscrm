import Link from "next/link";

import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function StaffEmptyState({ hasQuery = false }: { hasQuery?: boolean }) {
  return (
    <div className="rounded-lg border border-dashed border-zinc-300 bg-white px-6 py-12 text-center dark:border-zinc-700 dark:bg-zinc-900">
      <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
        {hasQuery ? "No staff match your filters" : "No staff members yet"}
      </h3>
      <p className="mx-auto mt-1 max-w-sm text-sm text-zinc-500 dark:text-zinc-400">
        {hasQuery
          ? "Try a different search or clear the filters."
          : "Create a staff profile linked to a system user to get started."}
      </p>
      {!hasQuery ? (
        <Link href="/staff/new" className={cn(buttonVariants({ size: "sm" }), "mt-4")}>
          Add staff member
        </Link>
      ) : null}
    </div>
  );
}

export function AttendanceEmptyState({ hasQuery = false }: { hasQuery?: boolean }) {
  return (
    <div className="rounded-lg border border-dashed border-zinc-300 bg-white px-6 py-12 text-center dark:border-zinc-700 dark:bg-zinc-900">
      <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
        {hasQuery ? "No attendance records match" : "No attendance records"}
      </h3>
      <p className="mx-auto mt-1 max-w-sm text-sm text-zinc-500 dark:text-zinc-400">
        {hasQuery
          ? "Adjust the date range or status filter."
          : "Mark check-in for staff to start building attendance history."}
      </p>
    </div>
  );
}

export function LeaveEmptyState({ hasQuery = false }: { hasQuery?: boolean }) {
  return (
    <div className="rounded-lg border border-dashed border-zinc-300 bg-white px-6 py-12 text-center dark:border-zinc-700 dark:bg-zinc-900">
      <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
        {hasQuery ? "No leave requests match" : "No leave requests"}
      </h3>
      <p className="mx-auto mt-1 max-w-sm text-sm text-zinc-500 dark:text-zinc-400">
        {hasQuery
          ? "Adjust the status or date filters."
          : "Leave requests submitted by staff will appear here."}
      </p>
    </div>
  );
}
