import Link from "next/link";
import { requirePermission } from "@/lib/rbac/session";
import { listLeads } from "@/lib/leads/service";
import { listLeadsQuerySchema } from "@/lib/leads/schemas";
import { LEAD_STATUSES, LEAD_PRIORITIES, statusLabel } from "@/lib/leads/constants";
import { LeadStatusBadge, PriorityBadge, formatLeadDate } from "@/components/leads/badges";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { LeadsEmptyState } from "@/components/leads/leads-empty";
import { LeadsTableSkeleton } from "@/components/leads/leads-skeleton";
import { Pagination } from "@/components/ui/pagination";
import { LeadsToolbar } from "@/components/leads/leads-toolbar";
import { Suspense } from "react";

export const dynamic = "force-dynamic";

const SORT_OPTIONS = [
  { value: "createdAt", label: "Created" },
  { value: "updatedAt", label: "Updated" },
  { value: "title", label: "Title" },
  { value: "status", label: "Status" },
];

type Search = { [key: string]: string | string[] | undefined };

function first(v: string | string[] | undefined): string | undefined {
  return Array.isArray(v) ? v[0] : v;
}

async function LeadsList({
  searchParams,
  scope,
}: {
  searchParams: Search;
  scope: import("@/lib/rbac/scope").ScopeActor;
}) {
  const parsedQuery = listLeadsQuerySchema.safeParse({
    page: first(searchParams.page) ?? "1",
    limit: first(searchParams.limit) ?? "20",
    q: first(searchParams.q) ?? undefined,
    status: first(searchParams.status) ?? undefined,
    priority: first(searchParams.priority) ?? undefined,
    sort: first(searchParams.sort) ?? "createdAt",
    order: first(searchParams.order) ?? "desc",
    includeArchived: first(searchParams.includeArchived) ?? "false",
  });

  const query = parsedQuery.success ? parsedQuery.data : listLeadsQuerySchema.parse({});
  const result = await listLeads(query, scope);

  if (result.items.length === 0 && !query.q && !query.status) {
    return <LeadsEmptyState />;
  }

  const buildQuery = (patch: Record<string, string>) => {
    const params = new URLSearchParams();
    const page = patch.page ?? String(query.page);
    if (page !== "1") params.set("page", page);
    if (query.q) params.set("q", query.q);
    if (query.status) params.set("status", query.status);
    if (query.priority) params.set("priority", query.priority);
    if (query.sort && query.sort !== "createdAt") params.set("sort", query.sort);
    if (query.order && query.order !== "desc") params.set("order", query.order);
    if (patch.status !== undefined) {
      params.delete("status");
      if (patch.status) params.set("status", patch.status);
    }
    if (patch.priority !== undefined) {
      params.delete("priority");
      if (patch.priority) params.set("priority", patch.priority);
    }
    if (patch.q !== undefined) {
      params.delete("q");
      if (patch.q) params.set("q", patch.q);
    }
    if (patch.sort) params.set("sort", patch.sort);
    if (patch.order) params.set("order", patch.order);
    const qs = params.toString();
    return qs ? `?${qs}` : "/leads";
  };

  const activeFilters: { key: "q" | "status" | "priority"; label: string }[] = [];
  if (query.q) activeFilters.push({ key: "q", label: `Search: ${query.q}` });
  if (query.status) {
    activeFilters.push({ key: "status", label: `Status: ${statusLabel(query.status)}` });
  }
  if (query.priority) {
    activeFilters.push({ key: "priority", label: `Priority: ${query.priority}` });
  }

  return (
    <div className="space-y-4">
      <form method="get" className="flex flex-wrap gap-2">
        <input
          name="q"
          defaultValue={query.q ?? ""}
          placeholder="Search leads…"
          className="h-9 w-56 rounded-md border border-zinc-200 bg-white px-3 text-sm focus:border-zinc-400 focus:outline-none dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
        />
        <select
          name="status"
          defaultValue={query.status ?? ""}
          className="h-9 rounded-md border border-zinc-200 bg-white px-2 text-sm text-zinc-900 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
        >
          <option value="">All statuses</option>
          {LEAD_STATUSES.map((s) => (
            <option key={s} value={s}>{statusLabel(s)}</option>
          ))}
        </select>
        <select
          name="priority"
          defaultValue={query.priority ?? ""}
          className="h-9 rounded-md border border-zinc-200 bg-white px-2 text-sm text-zinc-900 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
        >
          <option value="">All priorities</option>
          {LEAD_PRIORITIES.map((p) => (
            <option key={p} value={p}>{p}</option>
          ))}
        </select>
        <button
          type="submit"
          className="h-9 rounded-md bg-zinc-900 px-3 text-sm font-medium text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-white"
        >
          Filter
        </button>
      </form>

      <LeadsToolbar
        sortOptions={SORT_OPTIONS}
        sort={query.sort ?? "createdAt"}
        order={(query.order as "asc" | "desc") ?? "desc"}
        baseQuery={{
          q: query.q,
          status: query.status,
          priority: query.priority,
        }}
        activeFilters={activeFilters}
      />

      <div className="rounded-lg border border-zinc-200 bg-white overflow-x-auto dark:border-zinc-800 dark:bg-zinc-900">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-zinc-200 bg-zinc-50 text-xs uppercase tracking-wide text-zinc-500 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-400">
            <tr>
              <th className="px-4 py-3 font-medium">Title</th>
              <th className="px-4 py-3 font-medium">Status</th>
              <th className="px-4 py-3 font-medium">Priority</th>
              <th className="px-4 py-3 font-medium">Company</th>
              <th className="px-4 py-3 font-medium">Follow-up</th>
              <th className="px-4 py-3 font-medium">Created</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
            {result.items.map((lead) => (
              <tr key={lead.id} className="hover:bg-zinc-50 dark:hover:bg-zinc-800/60">
                <td className="px-4 py-3">
                  <Link
                    href={`/leads/${lead.id}`}
                    className="font-medium text-zinc-900 hover:underline dark:text-zinc-100"
                  >
                    {lead.title}
                  </Link>
                  {lead.contactName ? (
                    <p className="text-xs text-zinc-500 dark:text-zinc-400">{lead.contactName}</p>
                  ) : null}
                </td>
                <td className="px-4 py-3"><LeadStatusBadge status={lead.status} /></td>
                <td className="px-4 py-3"><PriorityBadge priority={lead.priority} /></td>
                <td className="px-4 py-3 text-zinc-600 dark:text-zinc-300">{lead.company ?? "—"}</td>
                <td className="px-4 py-3 text-zinc-600 dark:text-zinc-300">{formatLeadDate(lead.followUpAt)}</td>
                <td className="px-4 py-3 text-zinc-600 dark:text-zinc-300">{formatLeadDate(lead.createdAt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {result.items.length === 0 ? (
        <p className="text-sm text-zinc-500 dark:text-zinc-400">No leads match your filters.</p>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-3 text-sm text-zinc-500 dark:text-zinc-400">
        <span>
          {result.total} lead{result.total === 1 ? "" : "s"} · page {result.page} of {result.pageCount}
        </span>
        <Pagination
          page={result.page}
          pageCount={result.pageCount}
          hrefFor={(p) => buildQuery({ page: String(p) })}
        />
      </div>
    </div>
  );
}

export default async function LeadsPage({
  searchParams,
}: {
  searchParams: Promise<Search>;
}) {
  const user = await requirePermission("leads.view");
  const sp = await searchParams;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold tracking-tight">Leads</h2>
          <p className="text-sm text-zinc-500 dark:text-zinc-400">Enquiries and sales pipeline</p>
        </div>
        <div className="flex items-center gap-2">
          <Link href="/leads/board" className={cn(buttonVariants({ variant: "outline", size: "sm" }))}>
            Pipeline board
          </Link>
          <Link href="/leads/new" className={cn(buttonVariants({ size: "sm" }))}>
            New lead
          </Link>
        </div>
      </div>

      <Suspense fallback={<LeadsTableSkeleton />}>
        <LeadsList searchParams={sp} scope={user} />
      </Suspense>
    </div>
  );
}
