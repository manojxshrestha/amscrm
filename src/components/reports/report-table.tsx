import type { ReportColumn, ReportRow } from "@/lib/reports/constants";
import { formatCurrency, formatNumber } from "@/lib/format";

function formatCell(row: ReportRow, col: ReportColumn): string {
  const value = row[col.key];
  if (value === null || value === undefined) return "—";
  if (col.type === "money") {
    return typeof value === "number" ? formatCurrency(value) : String(value);
  }
  if (col.type === "number" && typeof value === "number") {
    return formatNumber(value);
  }
  return String(value);
}

export function ReportTable({
  columns,
  rows,
}: {
  columns: ReportColumn[];
  rows: ReportRow[];
}) {
  if (rows.length === 0) {
    return (
      <div className="rounded-lg border border-dashed border-zinc-300 bg-white px-6 py-12 text-center dark:border-zinc-700 dark:bg-zinc-900">
        <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100">No data</p>
        <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
          Nothing matched the selected period. Try a wider date range.
        </p>
      </div>
    );
  }

  return (
    <div className="overflow-x-auto rounded-lg border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
      <table className="w-full text-left text-sm">
        <thead className="border-b border-zinc-200 bg-zinc-50 text-xs uppercase tracking-wide text-zinc-500 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-400">
          <tr>
            {columns.map((col) => (
              <th
                key={col.key}
                className={
                  col.type === "number" || col.type === "money"
                    ? "px-4 py-3 text-right font-medium"
                    : "px-4 py-3 font-medium"
                }
              >
                {col.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-zinc-100">
          {rows.map((row, index) => (
            <tr key={index} className="hover:bg-zinc-50 dark:hover:bg-zinc-800/60">
              {columns.map((col) => (
                <td
                  key={col.key}
                  className={
                    col.type === "number" || col.type === "money"
                      ? "px-4 py-3 text-right tabular-nums text-zinc-800"
                      : "px-4 py-3 text-zinc-700 dark:text-zinc-300"
                  }
                >
                  {formatCell(row, col)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
