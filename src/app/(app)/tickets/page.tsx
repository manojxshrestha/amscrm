import Link from "next/link";
import { Suspense } from "react";

import { requirePermission } from "@/lib/rbac/session";
import { listTickets } from "@/lib/tickets/service";
import { listTicketsQuery } from "@/lib/tickets/schemas";
import { TICKET_STATUSES, TICKET_PRIORITIES, TICKET_SOURCES } from "@/lib/tickets/constants";
import {
  TicketPriorityBadge,
  TicketStatusBadge,
  formatDate,
} from "@/components/work/badges";
import { WorkEmptyState } from "@/components/work/empty";
import { WorkTableSkeleton } from "@/components/work/skeleton";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

type Search = { [key: string]: string | string[] | undefined };

function first(v: string | string[] | undefined): string | undefined {
  return Array.isArray(v) ? v[0] : v;
}

const statusLabels: Record<string, string> = {
  open: "Open",
  in_progress: "In progress",
  waiting: "Waiting",
  resolved: "Resolved",
  closed: "Closed",
};

const priorityLabels: Record<string, string> = {
  low: "Low",
  medium: "Medium",
  high: "High",
  urgent: "Urgent",
};

const sourceLabels: Record<string, string> = {
  internal: "Internal",
  customer: "Customer",
};

async function TicketList({
  searchParams,
  scope,
}: {
  searchParams: Search;
  scope: import("@/lib/rbac/scope").ScopeActor;
}) {
  const parsed = listTicketsQuery.safeParse({
    page: first(searchParams.page) ?? "1",
    pageSize: first(searchParams.pageSize) ?? "20",
    q: first(searchParams.q) ?? undefined,
    status: first(searchParams.status) ?? undefined,
    priority: first(searchParams.priority) ?? undefined,
    source: first(searchParams.source) ?? undefined,
    sort: first(searchParams.sort) ?? "createdAt",
    dir: first(searchParams.dir) ?? "desc",
  });

  const query = parsed.success ? parsed.data : listTicketsQuery.parse({});
  const result = await listTickets(query, scope);

  const hasQuery = Boolean(query.q || query.status || query.priority || query.source);

  if (result.items.length === 0 && !hasQuery) {
    return (
      <WorkEmptyState
        title="No tickets yet"
        description="Create a ticket to track a customer or internal issue."
        actionHref="/tickets/new"
        actionLabel="New ticket"
      />
    );
  }
  if (result.items.length === 0) {
    return <WorkEmptyState hasQuery title="" description="" />;
  }

  const buildQuery = (patch: Record<string, string>) => {
    const params = new URLSearchParams();
    params.set("page", String(patch.page ?? query.page));
    if (query.q) params.set("q", query.q);
    if (query.status) params.set("status", query.status);
    if (query.priority) params.set("priority", query.priority);
    if (query.source) params.set("source", query.source);
    if (patch.q) params.set("q", patch.q);
    if (patch.status) params.set("status", patch.status);
    if (patch.priority) params.set("priority", patch.priority);
    if (patch.source) params.set("source", patch.source);
    return `?${params.toString()}`;
  };

  return (
    <div className="space-y-4">
      <form method="get" className="flex flex-wrap gap-2">
        <input
          name="q"
          defaultValue={query.q ?? ""}
          placeholder="Search tickets…"
          className="h-9 w-56 rounded-md border border-zinc-200 bg-white px-3 text-sm focus:border-zinc-400 focus:outline-none dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
        />
        <select
          name="status"
          defaultValue={query.status ?? ""}
          className="h-9 rounded-md border border-zinc-200 bg-white px-2 text-sm dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
        >
          <option value="">All statuses</option>
          {TICKET_STATUSES.map((s) => (
            <option key={s} value={s}>
              {statusLabels[s]}
            </option>
          ))}
        </select>
        <select
          name="priority"
          defaultValue={query.priority ?? ""}
          className="h-9 rounded-md border border-zinc-200 bg-white px-2 text-sm dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
        >
          <option value="">All priorities</option>
          {TICKET_PRIORITIES.map((p) => (
            <option key={p} value={p}>
              {priorityLabels[p]}
            </option>
          ))}
        </select>
        <select
          name="source"
          defaultValue={query.source ?? ""}
          className="h-9 rounded-md border border-zinc-200 bg-white px-2 text-sm dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
        >
          <option value="">All sources</option>
          {TICKET_SOURCES.map((s) => (
            <option key={s} value={s}>
              {sourceLabels[s]}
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
              <th className="px-4 py-3 font-medium">#</th>
              <th className="px-4 py-3 font-medium">Subject</th>
              <th className="px-4 py-3 font-medium">Status</th>
              <th className="px-4 py-3 font-medium">Priority</th>
              <th className="px-4 py-3 font-medium">Source</th>
              <th className="px-4 py-3 font-medium">Customer</th>
              <th className="px-4 py-3 font-medium">Assignee</th>
              <th className="px-4 py-3 font-medium">Created</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
            {result.items.map((ticket) => (
              <tr key={ticket.id} className="hover:bg-zinc-50 dark:hover:bg-zinc-800/60">
                <td className="px-4 py-3 text-zinc-500 dark:text-zinc-400">{ticket.ticketNumber}</td>
                <td className="px-4 py-3">
                  <Link href={`/tickets/${ticket.id}`} className="font-medium text-zinc-900 hover:underline dark:text-zinc-100">
                    {ticket.subject}
                  </Link>
                </td>
                <td className="px-4 py-3">
                  <TicketStatusBadge status={ticket.status} />
                </td>
                <td className="px-4 py-3">
                  <TicketPriorityBadge priority={ticket.priority} />
                </td>
                <td className="px-4 py-3 text-zinc-600 dark:text-zinc-300">{sourceLabels[ticket.source] ?? ticket.source}</td>
                <td className="px-4 py-3 text-zinc-600 dark:text-zinc-300">{ticket.customer?.name ?? "—"}</td>
                <td className="px-4 py-3 text-zinc-600 dark:text-zinc-300">{ticket.assignedTo?.name ?? "—"}</td>
                <td className="px-4 py-3 text-zinc-600 dark:text-zinc-300">{formatDate(ticket.createdAt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="flex items-center justify-between text-sm text-zinc-500 dark:text-zinc-400">
        <span>
          {result.total} ticket{result.total === 1 ? "" : "s"} · page {result.page} of {result.pageCount}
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

export default async function TicketsPage({ searchParams }: { searchParams: Promise<Search> }) {
  const user = await requirePermission("tickets.view");
  const sp = await searchParams;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold tracking-tight">Tickets</h2>
          <p className="text-sm text-zinc-500 dark:text-zinc-400">Customer and internal issue tracking</p>
        </div>
        <Link href="/tickets/new" className={cn(buttonVariants({ size: "sm" }))}>
          New ticket
        </Link>
      </div>

      <Suspense fallback={<WorkTableSkeleton />}>
        <TicketList searchParams={sp} scope={user} />
      </Suspense>
    </div>
  );
}
