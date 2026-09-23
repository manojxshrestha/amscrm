import Link from "next/link";
import { notFound } from "next/navigation";

import { ForbiddenError } from "@/lib/errors";
import { getSessionUser, hasUserPermission, requirePermission } from "@/lib/rbac/session";
import { reportQuery } from "@/lib/reports/schemas";
import { getReportDefinition, runReport } from "@/lib/reports/service";
import { ReportTable } from "@/components/reports/report-table";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

type Search = { [key: string]: string | string[] | undefined };

function first(v: string | string[] | undefined): string | undefined {
  return Array.isArray(v) ? v[0] : v;
}

function toDateInput(value: string | undefined): string {
  if (!value) return "";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "";
  return d.toISOString().slice(0, 10);
}

export default async function ReportDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ key: string }>;
  searchParams: Promise<Search>;
}) {
  await requirePermission("reports.view");
  const { key } = await params;
  const sp = await searchParams;

  const definition = getReportDefinition(key);
  if (!definition) notFound();

  const user = await getSessionUser();
  if (!user || !hasUserPermission(user, definition.permission)) {
    throw new ForbiddenError(`Missing permission: ${definition.permission}`);
  }

  const parsed = reportQuery.safeParse({
    dateFrom: first(sp.dateFrom) ?? undefined,
    dateTo: first(sp.dateTo) ?? undefined,
  });
  const query = parsed.success ? parsed.data : {};

  const result = await runReport(key, query);

  const canExport = hasUserPermission(user, "reports.export");
  const exportParams = new URLSearchParams();
  if (query.dateFrom) exportParams.set("dateFrom", query.dateFrom.toISOString());
  if (query.dateTo) exportParams.set("dateTo", query.dateTo.toISOString());
  exportParams.set("format", "csv");
  const exportHref = `/api/reports/${definition.key}?${exportParams.toString()}`;

  const filterParams = new URLSearchParams();
  if (query.dateFrom) filterParams.set("dateFrom", toDateInput(first(sp.dateFrom)));
  if (query.dateTo) filterParams.set("dateTo", toDateInput(first(sp.dateTo)));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-sm text-zinc-500 dark:text-zinc-400">
            <Link href="/reports" className="hover:underline">
              Reports
            </Link>
            <span>/</span>
            <span>{definition.category}</span>
          </div>
          <h2 className="text-lg font-semibold tracking-tight">{definition.title}</h2>
          <p className="text-sm text-zinc-500 dark:text-zinc-400">{definition.description}</p>
        </div>
        <div className="flex items-center gap-2">
          {canExport ? (
            <a
              href={exportHref}
              className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
              download={`${definition.key}.csv`}
            >
              Export CSV
            </a>
          ) : null}
        </div>
      </div>

      {definition.supportsDateRange ? (
        <form method="get" className="flex flex-wrap items-end gap-2">
          <label className="block space-y-1 text-sm">
            <span className="font-medium text-zinc-700 dark:text-zinc-300">From</span>
            <input
              type="date"
              name="dateFrom"
              defaultValue={toDateInput(first(sp.dateFrom))}
              className="h-9 rounded-md border border-zinc-200 bg-white px-3 text-sm focus:border-zinc-400 focus:outline-none dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
            />
          </label>
          <label className="block space-y-1 text-sm">
            <span className="font-medium text-zinc-700 dark:text-zinc-300">To</span>
            <input
              type="date"
              name="dateTo"
              defaultValue={toDateInput(first(sp.dateTo))}
              className="h-9 rounded-md border border-zinc-200 bg-white px-3 text-sm focus:border-zinc-400 focus:outline-none dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
            />
          </label>
          <button
            type="submit"
            className="h-9 rounded-md bg-zinc-900 px-3 text-sm font-medium text-white hover:bg-zinc-800"
          >
            Apply
          </button>
          {filterParams.toString() ? (
            <Link
              href={`/reports/${definition.key}`}
              className={cn(buttonVariants({ variant: "ghost", size: "sm" }))}
            >
              Clear
            </Link>
          ) : null}
        </form>
      ) : null}

      <ReportTable columns={definition.columns} rows={result.rows} />

      <p className="text-xs text-zinc-400">
        Generated {new Date(result.generatedAt).toLocaleString("en-GB")} ·{" "}
        {result.rows.length} row{result.rows.length === 1 ? "" : "s"}
        {result.rows.length >= 100 ? " (capped at 100–200 rows; narrow the date range for more)" : ""}
      </p>
    </div>
  );
}
