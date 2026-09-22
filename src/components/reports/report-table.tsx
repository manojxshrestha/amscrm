import type { ReportColumn, ReportRow } from "@/lib/reports/constants";

function formatCell(row: ReportRow, col: ReportColumn): string {
  const value = row[col.key];
  if (value === null || value === undefined) return "—";
  if (col.type === "money") {
    return typeof value === "number"
      ? value.toLocaleString("en-GB", { minimumFractionDigits: 2, maximumFractionDigits: 2 })
      : String(value);
  }
  if (col.type === "number" && typeof value === "number") {
    return value.toLocaleString("en-GB");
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
      <div className="rounded-lg border border-dashed border-zinc-300 bg-white px-6 py-12 text-center">
        <p className="text-sm font-medium text-zinc-900">No data</p>
        <p className="mt-1 text-sm text-zinc-500">
          Nothing matched the selected period. Try a wider date range.
        </p>
      </div>
    );
  }

  return (
    <div className="overflow-x-auto rounded-lg border border-zinc-200 bg-white">
      <table className="w-full text-left text-sm">
        <thead className="border-b border-zinc-200 bg-zinc-50 text-xs uppercase tracking-wide text-zinc-500">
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
            <tr key={index} className="hover:bg-zinc-50">
              {columns.map((col) => (
                <td
                  key={col.key}
                  className={
                    col.type === "number" || col.type === "money"
                      ? "px-4 py-3 text-right tabular-nums text-zinc-800"
                      : "px-4 py-3 text-zinc-700"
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
