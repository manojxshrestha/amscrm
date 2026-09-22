import Link from "next/link";
import { Suspense } from "react";

import { requirePermission } from "@/lib/rbac/session";
import { listAttendance } from "@/lib/staff/service";
import { listAttendanceQuerySchema } from "@/lib/staff/schemas";
import { ATTENDANCE_STATUS_LABELS, ATTENDANCE_STATUSES } from "@/lib/staff/constants";
import {
  AttendanceStatusBadge,
  formatStaffDate,
  formatStaffName,
  formatStaffTime,
} from "@/components/staff/badges";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { AttendanceEmptyState } from "@/components/staff/staff-empty";
import { AttendanceTableSkeleton } from "@/components/staff/staff-skeleton";

export const dynamic = "force-dynamic";

type Search = { [key: string]: string | string[] | undefined };

function first(v: string | string[] | undefined): string | undefined {
  return Array.isArray(v) ? v[0] : v;
}

async function AttendanceList({ searchParams }: { searchParams: Search }) {
  const parsedQuery = listAttendanceQuerySchema.safeParse({
    page: first(searchParams.page) ?? "1",
    limit: first(searchParams.limit) ?? "20",
    staffId: first(searchParams.staffId) ?? undefined,
    from: first(searchParams.from) ?? undefined,
    to: first(searchParams.to) ?? undefined,
    status: first(searchParams.status) ?? undefined,
    sort: first(searchParams.sort) ?? "date",
    dir: first(searchParams.dir) ?? "desc",
  });

  const query = parsedQuery.success
    ? parsedQuery.data
    : listAttendanceQuerySchema.parse({});
  const result = await listAttendance(query);

  const hasFilters = Boolean(query.staffId || query.from || query.to || query.status);
  if (result.items.length === 0 && !hasFilters) {
    return <AttendanceEmptyState />;
  }
  if (result.items.length === 0) {
    return <AttendanceEmptyState hasQuery />;
  }

  const buildQuery = (patch: Record<string, string>) => {
    const params = new URLSearchParams();
    params.set("page", String(patch.page ?? query.page));
    if (query.status) params.set("status", query.status);
    if (query.from) params.set("from", query.from);
    if (query.to) params.set("to", query.to);
    if (patch.status) params.set("status", patch.status);
    return `?${params.toString()}`;
  };

  return (
    <div className="space-y-4">
      <form method="get" className="flex flex-wrap gap-2">
        <input
          name="from"
          type="date"
          defaultValue={query.from ?? ""}
          className="h-9 rounded-md border border-zinc-200 bg-white px-3 text-sm"
        />
        <input
          name="to"
          type="date"
          defaultValue={query.to ?? ""}
          className="h-9 rounded-md border border-zinc-200 bg-white px-3 text-sm"
        />
        <select
          name="status"
          defaultValue={query.status ?? ""}
          className="h-9 rounded-md border border-zinc-200 bg-white px-2 text-sm"
        >
          <option value="">All statuses</option>
          {ATTENDANCE_STATUSES.map((s) => (
            <option key={s} value={s}>
              {ATTENDANCE_STATUS_LABELS[s]}
            </option>
          ))}
        </select>
        <button
          type="submit"
          className="h-9 rounded-md bg-zinc-900 px-3 text-sm font-medium text-white hover:bg-zinc-800"
        >
          Filter
        </button>
      </form>

      <div className="overflow-x-auto rounded-lg border border-zinc-200 bg-white">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-zinc-200 bg-zinc-50 text-xs uppercase tracking-wide text-zinc-500">
            <tr>
              <th className="px-4 py-3 font-medium">Date</th>
              <th className="px-4 py-3 font-medium">Staff</th>
              <th className="px-4 py-3 font-medium">Department</th>
              <th className="px-4 py-3 font-medium">Check-in</th>
              <th className="px-4 py-3 font-medium">Check-out</th>
              <th className="px-4 py-3 font-medium">Status</th>
              <th className="px-4 py-3 font-medium">Work</th>
              <th className="px-4 py-3 font-medium">Corrected by</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-100">
            {result.items.map((row) => (
              <tr key={row.id} className="hover:bg-zinc-50">
                <td className="px-4 py-3 text-zinc-600">{formatStaffDate(row.date)}</td>
                <td className="px-4 py-3">
                  <Link
                    href={`/staff/${row.staff.id}`}
                    className="font-medium text-zinc-900 hover:underline"
                  >
                    {formatStaffName(row.staff.firstName, row.staff.lastName)}
                  </Link>
                </td>
                <td className="px-4 py-3 text-zinc-600">{row.staff.department?.name ?? "—"}</td>
                <td className="px-4 py-3 text-zinc-600">{formatStaffTime(row.checkIn)}</td>
                <td className="px-4 py-3 text-zinc-600">{formatStaffTime(row.checkOut)}</td>
                <td className="px-4 py-3">
                  <AttendanceStatusBadge status={row.status} />
                </td>
                <td className="px-4 py-3 text-zinc-600">
                  {row.workMinutes != null ? `${row.workMinutes}m` : "—"}
                </td>
                <td className="px-4 py-3 text-zinc-600">
                  {row.correctedBy?.name ?? row.correctedBy?.email ?? "—"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="flex items-center justify-between text-sm text-zinc-500">
        <span>
          {result.total} record{result.total === 1 ? "" : "s"} · page {result.page} of{" "}
          {result.pageCount}
        </span>
        <div className="flex gap-2">
          {query.page > 1 ? (
            <Link
              className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
              href={buildQuery({ page: String(query.page - 1) })}
            >
              Previous
            </Link>
          ) : null}
          {query.page < result.pageCount ? (
            <Link
              className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
              href={buildQuery({ page: String(query.page + 1) })}
            >
              Next
            </Link>
          ) : null}
        </div>
      </div>
    </div>
  );
}

export default async function AttendancePage({
  searchParams,
}: {
  searchParams: Promise<Search>;
}) {
  await requirePermission("attendance.view");
  const sp = await searchParams;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold tracking-tight">Attendance</h2>
          <p className="text-sm text-zinc-500">
            Daily check-ins, working hours, and audited corrections
          </p>
        </div>
      </div>

      <Suspense fallback={<AttendanceTableSkeleton />}>
        <AttendanceList searchParams={sp} />
      </Suspense>
    </div>
  );
}
