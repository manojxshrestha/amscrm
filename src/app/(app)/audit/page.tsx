import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { requirePermission } from "@/lib/rbac/session";
import { listAudit } from "@/lib/audit/service";
import { AUDIT_ACTION_LABELS } from "@/lib/audit/constants";

export const dynamic = "force-dynamic";

const ACTION_FILTERS = [
  "",
  "login.success",
  "login.failure",
  "lead.status_change",
  "quote.status_change",
  "order.status_change",
  "leave.approved",
  "leave.rejected",
  "attendance.corrected",
  "webhook.rejected",
] as const;

export default async function AuditPage({
  searchParams,
}: {
  searchParams: Promise<{ action?: string; page?: string; q?: string }>;
}) {
  await requirePermission("audit.view");
  const params = await searchParams;
  const action = params.action || undefined;
  const q = params.q || undefined;
  const page = Math.max(1, Number.parseInt(params.page ?? "1", 10) || 1);

  const result = await listAudit({ action, q, page });
  const totalPages = Math.max(1, Math.ceil(result.total / result.pageSize));

  function href(next: Record<string, string | number | undefined>): string {
    const sp = new URLSearchParams();
    const merged = { action, q, page: undefined, ...next };
    for (const [k, v] of Object.entries(merged)) {
      if (v === undefined || v === "") continue;
      sp.set(k, String(v));
    }
    const s = sp.toString();
    return s ? `/audit?${s}` : "/audit";
  }

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-lg font-semibold text-zinc-900 dark:text-zinc-100">Audit logs</h2>
        <p className="text-sm text-zinc-500 dark:text-zinc-400 dark:text-zinc-400">
          Immutable record of security-relevant actions · {result.total} entries
        </p>
      </div>

      <form method="GET" className="flex flex-wrap items-center gap-2">
        <input
          name="q"
          defaultValue={q ?? ""}
          placeholder="Search action, email, entity…"
          className="h-9 w-64 rounded-md border border-zinc-200 bg-white px-3 text-sm dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
        />
        <select
          name="action"
          defaultValue={action ?? ""}
          className="h-9 rounded-md border border-zinc-200 bg-white px-2 text-sm dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
        >
          {ACTION_FILTERS.map((a) => (
            <option key={a} value={a}>
              {a ? (AUDIT_ACTION_LABELS[a as keyof typeof AUDIT_ACTION_LABELS] ?? a) : "All actions"}
            </option>
          ))}
        </select>
        <button
          type="submit"
          className="h-9 rounded-md bg-zinc-900 px-3 text-sm font-medium text-white dark:bg-zinc-100 dark:text-zinc-900"
        >
          Filter
        </button>
        {(action || q) ? (
          <a href="/audit" className="h-9 rounded-md border border-zinc-200 px-3 py-2 text-sm text-zinc-600 dark:text-zinc-300 dark:border-zinc-700 dark:text-zinc-300">
            Clear
          </a>
        ) : null}
      </form>

      {result.items.length === 0 ? (
        <Card>
          <CardContent className="py-10 text-center text-sm text-zinc-500 dark:text-zinc-400">
            No audit entries match these filters.
          </CardContent>
        </Card>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-zinc-200 bg-zinc-50 text-xs uppercase text-zinc-500 dark:text-zinc-400 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-400">
              <tr>
                <th className="px-4 py-2">When</th>
                <th className="px-4 py-2">Action</th>
                <th className="px-4 py-2">Actor</th>
                <th className="px-4 py-2">Entity</th>
                <th className="px-4 py-2">IP</th>
              </tr>
            </thead>
            <tbody>
              {result.items.map((row) => (
                <tr key={row.id} className="border-b border-zinc-100 last:border-0 dark:border-zinc-800">
                  <td className="whitespace-nowrap px-4 py-2 text-zinc-600 dark:text-zinc-300">
                    {row.createdAt.toLocaleString()}
                  </td>
                  <td className="px-4 py-2">
                    <Badge variant={row.action.includes("failure") || row.action.includes("rejected") ? "destructive" : "secondary"}>
                      {AUDIT_ACTION_LABELS[row.action as keyof typeof AUDIT_ACTION_LABELS] ?? row.action}
                    </Badge>
                  </td>
                  <td className="px-4 py-2 text-zinc-700 dark:text-zinc-300">
                    {row.user?.name ?? row.email ?? row.userId ?? "—"}
                  </td>
                  <td className="px-4 py-2 text-zinc-600 dark:text-zinc-300">
                    {row.entityType ? (
                      <>
                        {row.entityType}
                        {row.entityId ? `#${row.entityId.slice(0, 8)}` : ""}
                      </>
                    ) : (
                      "—"
                    )}
                  </td>
                  <td className="px-4 py-2 font-mono text-xs text-zinc-500 dark:text-zinc-400">{row.ip ?? "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {totalPages > 1 ? (
        <div className="flex items-center justify-between text-sm">
          <span className="text-zinc-500 dark:text-zinc-400 dark:text-zinc-400">
            Page {result.page} of {totalPages}
          </span>
          <div className="flex gap-2">
            {result.page > 1 ? (
              <a className="rounded-md border border-zinc-200 px-3 py-1.5 dark:border-zinc-700 dark:text-zinc-300" href={href({ page: result.page - 1 })}>
                Previous
              </a>
            ) : null}
            {result.page < totalPages ? (
              <a className="rounded-md border border-zinc-200 px-3 py-1.5 dark:border-zinc-700 dark:text-zinc-300" href={href({ page: result.page + 1 })}>
                Next
              </a>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}
