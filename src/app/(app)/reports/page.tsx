import Link from "next/link";

import { getSessionUser, hasUserPermission, requirePermission } from "@/lib/rbac/session";
import {
  REPORT_CATEGORIES,
  REPORT_CATEGORY_LABELS,
  type ReportCategory,
} from "@/lib/reports/constants";
import { filterReportsForPermissions, listReportDefinitions } from "@/lib/reports/service";

export const dynamic = "force-dynamic";

export default async function ReportsPage() {
  await requirePermission("reports.view");
  const user = await getSessionUser();

  const reports = filterReportsForPermissions(
    listReportDefinitions(),
    user?.permissions ?? [],
  );

  const byCategory = REPORT_CATEGORIES.map((category) => ({
    category,
    items: reports.filter((r) => r.category === category),
  })).filter((g) => g.items.length > 0);

  const canExport = user ? hasUserPermission(user, "reports.export") : false;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold tracking-tight">Reports</h2>
          <p className="text-sm text-zinc-500">
            Sales, operations, customer and staff reports
            {canExport ? " · CSV export available on each report" : ""}
          </p>
        </div>
      </div>

      {byCategory.length === 0 ? (
        <div className="rounded-lg border border-dashed border-zinc-300 bg-white px-6 py-12 text-center">
          <p className="text-sm font-medium text-zinc-900">No reports available</p>
          <p className="mt-1 text-sm text-zinc-500">
            You do not have permission to view any reports.
          </p>
        </div>
      ) : (
        byCategory.map((group) => (
          <section key={group.category} className="space-y-3">
            <h3 className="text-sm font-semibold uppercase tracking-wide text-zinc-500">
              {REPORT_CATEGORY_LABELS[group.category as ReportCategory]}
            </h3>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {group.items.map((report) => (
                <Link
                  key={report.key}
                  href={`/reports/${report.key}`}
                  className="rounded-lg border border-zinc-200 bg-white p-4 transition-colors hover:border-zinc-400 hover:bg-zinc-50"
                >
                  <p className="font-medium text-zinc-900">{report.title}</p>
                  <p className="mt-1 text-sm text-zinc-500">{report.description}</p>
                  {report.supportsDateRange ? (
                    <span className="mt-3 inline-block rounded-full bg-zinc-100 px-2 py-0.5 text-xs text-zinc-600">
                      Date range
                    </span>
                  ) : (
                    <span className="mt-3 inline-block rounded-full bg-zinc-100 px-2 py-0.5 text-xs text-zinc-600">
                      All time
                    </span>
                  )}
                </Link>
              ))}
            </div>
          </section>
        ))
      )}
    </div>
  );
}
