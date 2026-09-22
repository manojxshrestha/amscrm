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
import { Suspense } from "react";

export const dynamic = "force-dynamic";

type Search = { [key: string]: string | string[] | undefined };

function first(v: string | string[] | undefined): string | undefined {
  return Array.isArray(v) ? v[0] : v;
}

async function LeadsList({ searchParams }: { searchParams: Search }) {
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
  const result = await listLeads(query);

  if (result.items.length === 0 && !query.q && !query.status) {
    return <LeadsEmptyState />;
  }

  const buildQuery = (patch: Record<string, string>) => {
    const params = new URLSearchParams();
    params.set("page", String(patch.page ?? query.page));
    if (query.q) params.set("q", query.q);
    if (query.status) params.set("status", query.status);
    if (query.priority) params.set("priority", query.priority);
    if (patch.status) params.set("status", patch.status);
    if (patch.q !== undefined) {
      if (patch.q) params.set("q", patch.q);
    }
    return `?${params.toString()}`;
  };

  return (
    <div className="space-y-4">
      <form method="get" className="flex flex-wrap gap-2">
        <input
          name="q"
          defaultValue={query.q ?? ""}
          placeholder="Search leads…"
          className="h-9 w-56 rounded-md border border-zinc-200 bg-white px-3 text-sm focus:border-zinc-400 focus:outline-none"
        />
        <select
          name="status"
          defaultValue={query.status ?? ""}
          className="h-9 rounded-md border border-zinc-200 bg-white px-2 text-sm"
        >
          <option value="">All statuses</option>
          {LEAD_STATUSES.map((s) => (
            <option key={s} value={s}>{statusLabel(s)}</option>
          ))}
        </select>
        <select
          name="priority"
          defaultValue={query.priority ?? ""}
          className="h-9 rounded-md border border-zinc-200 bg-white px-2 text-sm"
        >
          <option value="">All priorities</option>
          {LEAD_PRIORITIES.map((p) => (
            <option key={p} value={p}>{p}</option>
          ))}
        </select>
        <button
          type="submit"
          className="h-9 rounded-md bg-zinc-900 px-3 text-sm font-medium text-white hover:bg-zinc-800"
        >
          Filter
        </button>
      </form>

      <div className="rounded-lg border border-zinc-200 bg-white overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-zinc-200 bg-zinc-50 text-xs uppercase tracking-wide text-zinc-500">
            <tr>
              <th className="px-4 py-3 font-medium">Title</th>
              <th className="px-4 py-3 font-medium">Status</th>
              <th className="px-4 py-3 font-medium">Priority</th>
              <th className="px-4 py-3 font-medium">Company</th>
              <th className="px-4 py-3 font-medium">Follow-up</th>
              <th className="px-4 py-3 font-medium">Created</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-100">
            {result.items.map((lead) => (
              <tr key={lead.id} className="hover:bg-zinc-50">
                <td className="px-4 py-3">
                  <Link
                    href={`/leads/${lead.id}`}
                    className="font-medium text-zinc-900 hover:underline"
                  >
                    {lead.title}
                  </Link>
                  {lead.contactName ? (
                    <p className="text-xs text-zinc-500">{lead.contactName}</p>
                  ) : null}
                </td>
                <td className="px-4 py-3"><LeadStatusBadge status={lead.status} /></td>
                <td className="px-4 py-3"><PriorityBadge priority={lead.priority} /></td>
                <td className="px-4 py-3 text-zinc-600">{lead.company ?? "—"}</td>
                <td className="px-4 py-3 text-zinc-600">{formatLeadDate(lead.followUpAt)}</td>
                <td className="px-4 py-3 text-zinc-600">{formatLeadDate(lead.createdAt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {result.items.length === 0 ? (
        <p className="text-sm text-zinc-500">No leads match your filters.</p>
      ) : null}

      <div className="flex items-center justify-between text-sm text-zinc-500">
        <span>
          {result.total} lead{result.total === 1 ? "" : "s"} · page {result.page} of {result.pageCount}
        </span>
        <div className="flex gap-2">
          {query.page > 1 ? (
            <Link className={cn(buttonVariants({ variant: "outline", size: "sm" }))} href={buildQuery({ page: String(query.page - 1) })}>
              Previous
            </Link>
          ) : null}
          {query.page < result.pageCount ? (
            <Link className={cn(buttonVariants({ variant: "outline", size: "sm" }))} href={buildQuery({ page: String(query.page + 1) })}>
              Next
            </Link>
          ) : null}
        </div>
      </div>
    </div>
  );
}

export default async function LeadsPage({
  searchParams,
}: {
  searchParams: Promise<Search>;
}) {
  await requirePermission("leads.view");
  const sp = await searchParams;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold tracking-tight">Leads</h2>
          <p className="text-sm text-zinc-500">Enquiries and sales pipeline</p>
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
        <LeadsList searchParams={sp} />
      </Suspense>
    </div>
  );
}
