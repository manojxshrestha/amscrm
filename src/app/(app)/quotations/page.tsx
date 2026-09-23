import Link from "next/link";
import { Suspense } from "react";

import { requirePermission } from "@/lib/rbac/session";
import { listQuotes } from "@/lib/quotations/service";
import { listQuotesQuerySchema } from "@/lib/quotations/schemas";
import { QUOTE_STATUSES, QUOTE_STATUS_LABELS } from "@/lib/quotations/constants";
import {
  QuoteStatusBadge,
  formatQuoteDate,
  formatQuoteMoney,
} from "@/components/quotations/badges";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { QuotationsEmptyState } from "@/components/quotations/quotations-empty";
import { QuotationsTableSkeleton } from "@/components/quotations/quotations-skeleton";

export const dynamic = "force-dynamic";

type Search = { [key: string]: string | string[] | undefined };

function first(v: string | string[] | undefined): string | undefined {
  return Array.isArray(v) ? v[0] : v;
}

async function QuotationsList({
  searchParams,
  scope,
}: {
  searchParams: Search;
  scope: import("@/lib/rbac/scope").ScopeActor;
}) {
  const parsedQuery = listQuotesQuerySchema.safeParse({
    page: first(searchParams.page) ?? "1",
    limit: first(searchParams.limit) ?? "20",
    q: first(searchParams.q) ?? undefined,
    status: first(searchParams.status) ?? undefined,
    filter: first(searchParams.filter) ?? "open",
    customerId: first(searchParams.customerId) ?? undefined,
    sort: first(searchParams.sort) ?? "createdAt",
    order: first(searchParams.order) ?? "desc",
    includeArchived: first(searchParams.includeArchived) ?? "false",
  });

  const query = parsedQuery.success
    ? parsedQuery.data
    : listQuotesQuerySchema.parse({});
  const result = await listQuotes(query, scope);

  if (result.items.length === 0 && !query.q && query.filter === "open") {
    return <QuotationsEmptyState />;
  }
  if (result.items.length === 0) {
    return <QuotationsEmptyState hasQuery />;
  }

  const buildQuery = (patch: Record<string, string>) => {
    const params = new URLSearchParams();
    params.set("page", String(patch.page ?? query.page));
    params.set("filter", query.filter);
    if (query.q) params.set("q", query.q);
    if (query.status) params.set("status", query.status);
    if (patch.filter) params.set("filter", patch.filter);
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
          placeholder="Search quotations…"
          className="h-9 w-56 rounded-md border border-zinc-200 bg-white px-3 text-sm focus:border-zinc-400 focus:outline-none dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
        />
        <select
          name="filter"
          defaultValue={query.filter}
          className="h-9 rounded-md border border-zinc-200 bg-white px-2 text-sm dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
        >
          <option value="open">Open</option>
          <option value="all">All</option>
          {QUOTE_STATUSES.map((s) => (
            <option key={s} value={s}>
              {QUOTE_STATUS_LABELS[s]}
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
              <th className="px-4 py-3 font-medium">Quote #</th>
              <th className="px-4 py-3 font-medium">Customer</th>
              <th className="px-4 py-3 font-medium">Status</th>
              <th className="px-4 py-3 font-medium">Assigned</th>
              <th className="px-4 py-3 font-medium">Valid until</th>
              <th className="px-4 py-3 font-medium">Total</th>
              <th className="px-4 py-3 font-medium">Created</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
            {result.items.map((quote) => (
              <tr key={quote.id} className="hover:bg-zinc-50 dark:hover:bg-zinc-800/60">
                <td className="px-4 py-3">
                  <Link
                    href={`/quotations/${quote.id}`}
                    className="font-medium text-zinc-900 hover:underline dark:text-zinc-100"
                  >
                    {quote.quoteNumber}
                  </Link>
                  {quote.version > 1 ? (
                    <span className="ml-2 text-xs text-zinc-500 dark:text-zinc-400">v{quote.version}</span>
                  ) : null}
                </td>
                <td className="px-4 py-3 text-zinc-600 dark:text-zinc-300">{quote.customer.name}</td>
                <td className="px-4 py-3">
                  <QuoteStatusBadge status={quote.status} />
                </td>
                <td className="px-4 py-3 text-zinc-600 dark:text-zinc-300">
                  {quote.assignedTo?.name ?? quote.assignedTo?.email ?? "—"}
                </td>
                <td className="px-4 py-3 text-zinc-600 dark:text-zinc-300">{formatQuoteDate(quote.validUntil)}</td>
                <td className="px-4 py-3 text-zinc-600 dark:text-zinc-300">
                  {formatQuoteMoney(quote.total, quote.currency)}
                </td>
                <td className="px-4 py-3 text-zinc-600 dark:text-zinc-300">{formatQuoteDate(quote.createdAt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="flex items-center justify-between text-sm text-zinc-500 dark:text-zinc-400">
        <span>
          {result.total} quotation{result.total === 1 ? "" : "s"} · page {result.page} of{" "}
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

export default async function QuotationsPage({
  searchParams,
}: {
  searchParams: Promise<Search>;
}) {
  const user = await requirePermission("quotations.view");
  const sp = await searchParams;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold tracking-tight">Quotations</h2>
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            Draft, send, negotiate, and convert quotations to orders
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link href="/quotations/new" className={cn(buttonVariants({ size: "sm" }))}>
            New quotation
          </Link>
        </div>
      </div>

      <Suspense fallback={<QuotationsTableSkeleton />}>
        <QuotationsList searchParams={sp} scope={user} />
      </Suspense>
    </div>
  );
}
