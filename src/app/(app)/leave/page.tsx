import Link from "next/link";
import { Suspense } from "react";

import { requirePermission } from "@/lib/rbac/session";
import { listLeaveRequests } from "@/lib/staff/service";
import { listLeaveQuerySchema } from "@/lib/staff/schemas";
import { LEAVE_STATUS_LABELS, LEAVE_STATUSES } from "@/lib/staff/constants";
import {
  LeaveStatusBadge,
  formatStaffDate,
  formatStaffName,
} from "@/components/staff/badges";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { LeaveEmptyState } from "@/components/staff/staff-empty";
import { LeaveTableSkeleton } from "@/components/staff/staff-skeleton";

export const dynamic = "force-dynamic";

type Search = { [key: string]: string | string[] | undefined };

function first(v: string | string[] | undefined): string | undefined {
  return Array.isArray(v) ? v[0] : v;
}

async function LeaveList({ searchParams }: { searchParams: Search }) {
  const parsedQuery = listLeaveQuerySchema.safeParse({
    page: first(searchParams.page) ?? "1",
    limit: first(searchParams.limit) ?? "20",
    staffId: first(searchParams.staffId) ?? undefined,
    status: first(searchParams.status) ?? undefined,
    leaveTypeId: first(searchParams.leaveTypeId) ?? undefined,
    from: first(searchParams.from) ?? undefined,
    to: first(searchParams.to) ?? undefined,
    sort: first(searchParams.sort) ?? "startDate",
    dir: first(searchParams.dir) ?? "desc",
  });

  const query = parsedQuery.success
    ? parsedQuery.data
    : listLeaveQuerySchema.parse({});
  const result = await listLeaveRequests(query);

  const hasFilters = Boolean(query.staffId || query.status || query.leaveTypeId || query.from || query.to);
  if (result.items.length === 0 && !hasFilters) {
    return <LeaveEmptyState />;
  }
  if (result.items.length === 0) {
    return <LeaveEmptyState hasQuery />;
  }

  const buildQuery = (patch: Record<string, string>) => {
    const params = new URLSearchParams();
    params.set("page", String(patch.page ?? query.page));
    if (query.status) params.set("status", query.status);
    if (patch.status) params.set("status", patch.status);
    return `?${params.toString()}`;
  };

  return (
    <div className="space-y-4">
      <form method="get" className="flex flex-wrap gap-2">
        <select
          name="status"
          defaultValue={query.status ?? ""}
          className="h-9 rounded-md border border-zinc-200 bg-white px-2 text-sm"
        >
          <option value="">All statuses</option>
          {LEAVE_STATUSES.map((s) => (
            <option key={s} value={s}>
              {LEAVE_STATUS_LABELS[s]}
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
              <th className="px-4 py-3 font-medium">Staff</th>
              <th className="px-4 py-3 font-medium">Type</th>
              <th className="px-4 py-3 font-medium">From</th>
              <th className="px-4 py-3 font-medium">To</th>
              <th className="px-4 py-3 font-medium">Status</th>
              <th className="px-4 py-3 font-medium">Decided by</th>
              <th className="px-4 py-3 font-medium">Decided at</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-100">
            {result.items.map((row) => (
              <tr key={row.id} className="hover:bg-zinc-50">
                <td className="px-4 py-3">
                  <Link
                    href={`/staff/${row.staff.id}`}
                    className="font-medium text-zinc-900 hover:underline"
                  >
                    {formatStaffName(row.staff.firstName, row.staff.lastName)}
                  </Link>
                </td>
                <td className="px-4 py-3 text-zinc-600">
                  {row.leaveType.name}
                  <span className="ml-1 text-xs text-zinc-400">({row.leaveType.payType})</span>
                </td>
                <td className="px-4 py-3 text-zinc-600">{formatStaffDate(row.startDate)}</td>
                <td className="px-4 py-3 text-zinc-600">{formatStaffDate(row.endDate)}</td>
                <td className="px-4 py-3">
                  <LeaveStatusBadge status={row.status} />
                </td>
                <td className="px-4 py-3 text-zinc-600">
                  {row.decidedBy?.name ?? row.decidedBy?.email ?? "—"}
                </td>
                <td className="px-4 py-3 text-zinc-600">{formatStaffDate(row.decidedAt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="flex items-center justify-between text-sm text-zinc-500">
        <span>
          {result.total} request{result.total === 1 ? "" : "s"} · page {result.page} of{" "}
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

export default async function LeavePage({
  searchParams,
}: {
  searchParams: Promise<Search>;
}) {
  await requirePermission("leave.view");
  const sp = await searchParams;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold tracking-tight">Leave</h2>
          <p className="text-sm text-zinc-500">
            Leave requests with auditable approval decisions
          </p>
        </div>
      </div>

      <Suspense fallback={<LeaveTableSkeleton />}>
        <LeaveList searchParams={sp} />
      </Suspense>
    </div>
  );
}
