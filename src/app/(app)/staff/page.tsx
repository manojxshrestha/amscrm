import Link from "next/link";
import { Suspense } from "react";

import { requirePermission } from "@/lib/rbac/session";
import { listStaff } from "@/lib/staff/service";
import { listStaffQuerySchema } from "@/lib/staff/schemas";
import { EMPLOYMENT_STATUS_LABELS, EMPLOYMENT_STATUSES } from "@/lib/staff/constants";
import {
  EmploymentStatusBadge,
  formatStaffDate,
  formatStaffName,
} from "@/components/staff/badges";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { StaffEmptyState } from "@/components/staff/staff-empty";
import { StaffTableSkeleton } from "@/components/staff/staff-skeleton";

export const dynamic = "force-dynamic";

type Search = { [key: string]: string | string[] | undefined };

function first(v: string | string[] | undefined): string | undefined {
  return Array.isArray(v) ? v[0] : v;
}

async function StaffList({ searchParams }: { searchParams: Search }) {
  const parsedQuery = listStaffQuerySchema.safeParse({
    page: first(searchParams.page) ?? "1",
    limit: first(searchParams.limit) ?? "20",
    search: first(searchParams.search) ?? undefined,
    departmentId: first(searchParams.departmentId) ?? undefined,
    employmentStatus: first(searchParams.employmentStatus) ?? undefined,
    sort: first(searchParams.sort) ?? "createdAt",
    dir: first(searchParams.dir) ?? "desc",
  });

  const query = parsedQuery.success
    ? parsedQuery.data
    : listStaffQuerySchema.parse({});
  const result = await listStaff(query);

  if (result.items.length === 0 && !query.search) {
    return <StaffEmptyState />;
  }
  if (result.items.length === 0) {
    return <StaffEmptyState hasQuery />;
  }

  const buildQuery = (patch: Record<string, string>) => {
    const params = new URLSearchParams();
    params.set("page", String(patch.page ?? query.page));
    if (query.search) params.set("search", query.search);
    if (query.employmentStatus) params.set("employmentStatus", query.employmentStatus);
    if (patch.search) params.set("search", patch.search);
    if (patch.employmentStatus) params.set("employmentStatus", patch.employmentStatus);
    return `?${params.toString()}`;
  };

  return (
    <div className="space-y-4">
      <form method="get" className="flex flex-wrap gap-2">
        <input
          name="search"
          defaultValue={query.search ?? ""}
          placeholder="Search staff…"
          className="h-9 w-56 rounded-md border border-zinc-200 bg-white px-3 text-sm focus:border-zinc-400 focus:outline-none dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
        />
        <select
          name="employmentStatus"
          defaultValue={query.employmentStatus ?? ""}
          className="h-9 rounded-md border border-zinc-200 bg-white px-2 text-sm dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
        >
          <option value="">All statuses</option>
          {EMPLOYMENT_STATUSES.map((s) => (
            <option key={s} value={s}>
              {EMPLOYMENT_STATUS_LABELS[s]}
            </option>
          ))}
        </select>
        <button
          type="submit"
          className="h-9 rounded-md bg-zinc-900 px-3 text-sm font-medium text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200"
        >
          Filter
        </button>
      </form>

      <div className="overflow-x-auto rounded-lg border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-zinc-200 bg-zinc-50 text-xs uppercase tracking-wide text-zinc-500 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-400">
            <tr>
              <th className="px-4 py-3 font-medium">Name</th>
              <th className="px-4 py-3 font-medium">Employee #</th>
              <th className="px-4 py-3 font-medium">Department</th>
              <th className="px-4 py-3 font-medium">Position</th>
              <th className="px-4 py-3 font-medium">Status</th>
              <th className="px-4 py-3 font-medium">Joined</th>
              <th className="px-4 py-3 font-medium">Email</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
            {result.items.map((member) => (
              <tr key={member.id} className="hover:bg-zinc-50 dark:hover:bg-zinc-800/60">
                <td className="px-4 py-3">
                  <Link
                    href={`/staff/${member.id}`}
                    className="font-medium text-zinc-900 hover:underline dark:text-zinc-100"
                  >
                    {formatStaffName(member.firstName, member.lastName)}
                  </Link>
                </td>
                <td className="px-4 py-3 text-zinc-600 dark:text-zinc-300">{member.employeeNumber ?? "—"}</td>
                <td className="px-4 py-3 text-zinc-600 dark:text-zinc-300">{member.department?.name ?? "—"}</td>
                <td className="px-4 py-3 text-zinc-600 dark:text-zinc-300">{member.position ?? "—"}</td>
                <td className="px-4 py-3">
                  <EmploymentStatusBadge status={member.employmentStatus} />
                </td>
                <td className="px-4 py-3 text-zinc-600 dark:text-zinc-300">{formatStaffDate(member.joiningDate)}</td>
                <td className="px-4 py-3 text-zinc-600 dark:text-zinc-300">{member.user.email}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="flex items-center justify-between text-sm text-zinc-500 dark:text-zinc-400 dark:text-zinc-400">
        <span>
          {result.total} member{result.total === 1 ? "" : "s"} · page {result.page} of{" "}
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

export default async function StaffPage({
  searchParams,
}: {
  searchParams: Promise<Search>;
}) {
  await requirePermission("staff.view");
  const sp = await searchParams;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold tracking-tight">Staff</h2>
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            Directory of employees, departments, and reporting lines
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link href="/staff/new" className={cn(buttonVariants({ size: "sm" }))}>
            Add staff member
          </Link>
        </div>
      </div>

      <Suspense fallback={<StaffTableSkeleton />}>
        <StaffList searchParams={sp} />
      </Suspense>
    </div>
  );
}
