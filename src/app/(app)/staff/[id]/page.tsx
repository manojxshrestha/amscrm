import Link from "next/link";
import { notFound } from "next/navigation";

import { requirePermission } from "@/lib/rbac/session";
import { getStaff } from "@/lib/staff/service";
import { AttendanceStatusBadge, LeaveStatusBadge, EmploymentStatusBadge, formatStaffDate, formatStaffName, formatStaffTime } from "@/components/staff/badges";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function StaffDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requirePermission("staff.view");
  const { id } = await params;

  let staff;
  try {
    staff = await getStaff(id);
  } catch {
    notFound();
  }

  if (!staff) notFound();

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-3">
            <h2 className="text-lg font-semibold tracking-tight">
              {formatStaffName(staff.firstName, staff.lastName)}
            </h2>
            <EmploymentStatusBadge status={staff.employmentStatus} />
          </div>
          <p className="text-sm text-zinc-500">
            {[staff.position, staff.department?.name, staff.employeeNumber]
              .filter(Boolean)
              .join(" · ") || "Staff profile"}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link href="/staff" className={cn(buttonVariants({ variant: "outline", size: "sm" }))}>
            Back to staff
          </Link>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <section className="rounded-lg border border-zinc-200 bg-white p-4">
          <h3 className="text-sm font-semibold text-zinc-900">Profile</h3>
          <dl className="mt-3 space-y-2 text-sm">
            <div className="flex justify-between gap-4">
              <dt className="text-zinc-500">Email</dt>
              <dd className="text-zinc-900">{staff.user.email}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-zinc-500">Phone</dt>
              <dd className="text-zinc-900">{staff.phone ?? "—"}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-zinc-500">Emergency contact</dt>
              <dd className="text-zinc-900">{staff.emergencyContact ?? "—"}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-zinc-500">Manager</dt>
              <dd className="text-zinc-900">
                {staff.manager
                  ? formatStaffName(staff.manager.firstName, staff.manager.lastName)
                  : "—"}
              </dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-zinc-500">Joined</dt>
              <dd className="text-zinc-900">{formatStaffDate(staff.joiningDate)}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-zinc-500">Leaving</dt>
              <dd className="text-zinc-900">{formatStaffDate(staff.leavingDate)}</dd>
            </div>
          </dl>
          {staff.notes ? (
            <div className="mt-4 border-t border-zinc-100 pt-3">
              <p className="text-xs font-medium uppercase tracking-wide text-zinc-400">Notes</p>
              <p className="mt-1 whitespace-pre-wrap text-sm text-zinc-700">{staff.notes}</p>
            </div>
          ) : null}
        </section>

        <section className="rounded-lg border border-zinc-200 bg-white p-4">
          <h3 className="text-sm font-semibold text-zinc-900">Direct reports</h3>
          {staff.directReports.length === 0 ? (
            <p className="mt-2 text-sm text-zinc-500">No direct reports.</p>
          ) : (
            <ul className="mt-3 space-y-2 text-sm">
              {staff.directReports.map((report) => (
                <li key={report.id} className="flex items-center justify-between gap-2">
                  <Link
                    href={`/staff/${report.id}`}
                    className="font-medium text-zinc-900 hover:underline"
                  >
                    {formatStaffName(report.firstName, report.lastName)}
                  </Link>
                  <span className="text-zinc-500">{report.position ?? ""}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <section className="rounded-lg border border-zinc-200 bg-white">
        <div className="border-b border-zinc-100 px-4 py-3">
          <h3 className="text-sm font-semibold text-zinc-900">Recent attendance</h3>
        </div>
        {staff.attendance.length === 0 ? (
          <p className="px-4 py-4 text-sm text-zinc-500">No attendance records yet.</p>
        ) : (
          <table className="w-full text-left text-sm">
            <thead className="border-b border-zinc-200 bg-zinc-50 text-xs uppercase tracking-wide text-zinc-500">
              <tr>
                <th className="px-4 py-2 font-medium">Date</th>
                <th className="px-4 py-2 font-medium">In</th>
                <th className="px-4 py-2 font-medium">Out</th>
                <th className="px-4 py-2 font-medium">Status</th>
                <th className="px-4 py-2 font-medium">Work</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              {staff.attendance.map((row) => (
                <tr key={row.id}>
                  <td className="px-4 py-2 text-zinc-600">{formatStaffDate(row.date)}</td>
                  <td className="px-4 py-2 text-zinc-600">{formatStaffTime(row.checkIn)}</td>
                  <td className="px-4 py-2 text-zinc-600">{formatStaffTime(row.checkOut)}</td>
                  <td className="px-4 py-2">
                    <AttendanceStatusBadge status={row.status} />
                  </td>
                  <td className="px-4 py-2 text-zinc-600">
                    {row.workMinutes != null ? `${row.workMinutes}m` : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      <section className="rounded-lg border border-zinc-200 bg-white">
        <div className="border-b border-zinc-100 px-4 py-3">
          <h3 className="text-sm font-semibold text-zinc-900">Leave history</h3>
        </div>
        {staff.leaveRequests.length === 0 ? (
          <p className="px-4 py-4 text-sm text-zinc-500">No leave requests yet.</p>
        ) : (
          <table className="w-full text-left text-sm">
            <thead className="border-b border-zinc-200 bg-zinc-50 text-xs uppercase tracking-wide text-zinc-500">
              <tr>
                <th className="px-4 py-2 font-medium">Type</th>
                <th className="px-4 py-2 font-medium">From</th>
                <th className="px-4 py-2 font-medium">To</th>
                <th className="px-4 py-2 font-medium">Status</th>
                <th className="px-4 py-2 font-medium">Decided by</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              {staff.leaveRequests.map((row) => (
                <tr key={row.id}>
                  <td className="px-4 py-2 text-zinc-600">{row.leaveType.name}</td>
                  <td className="px-4 py-2 text-zinc-600">{formatStaffDate(row.startDate)}</td>
                  <td className="px-4 py-2 text-zinc-600">{formatStaffDate(row.endDate)}</td>
                  <td className="px-4 py-2">
                    <LeaveStatusBadge status={row.status} />
                  </td>
                  <td className="px-4 py-2 text-zinc-600">
                    {row.decidedBy?.name ?? row.decidedBy?.email ?? "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </div>
  );
}
