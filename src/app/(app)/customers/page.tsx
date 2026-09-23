import Link from "next/link";
import { requirePermission } from "@/lib/rbac/session";
import { listCustomers } from "@/lib/customers/service";
import { listCustomersQuerySchema } from "@/lib/customers/schemas";
import { CUSTOMER_STATUSES, CUSTOMER_TYPES, statusLabel } from "@/lib/customers/constants";
import {
  CustomerStatusBadge,
  CustomerTypeBadge,
  formatCustomerDate,
} from "@/components/customers/badges";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { CustomersEmptyState } from "@/components/customers/customers-empty";
import { CustomersTableSkeleton } from "@/components/customers/customers-skeleton";
import { Suspense } from "react";

export const dynamic = "force-dynamic";

type Search = { [key: string]: string | string[] | undefined };

function first(v: string | string[] | undefined): string | undefined {
  return Array.isArray(v) ? v[0] : v;
}

async function CustomersList({
  searchParams,
  scope,
}: {
  searchParams: Search;
  scope: import("@/lib/rbac/scope").ScopeActor;
}) {
  const parsedQuery = listCustomersQuerySchema.safeParse({
    page: first(searchParams.page) ?? "1",
    limit: first(searchParams.limit) ?? "20",
    q: first(searchParams.q) ?? undefined,
    status: first(searchParams.status) ?? undefined,
    type: first(searchParams.type) ?? undefined,
    sort: first(searchParams.sort) ?? "createdAt",
    order: first(searchParams.order) ?? "desc",
    includeArchived: first(searchParams.includeArchived) ?? "false",
  });

  const query = parsedQuery.success ? parsedQuery.data : listCustomersQuerySchema.parse({});
  const result = await listCustomers(query, scope);

  if (result.items.length === 0 && !query.q && !query.status) {
    return <CustomersEmptyState />;
  }

  const buildQuery = (patch: Record<string, string>) => {
    const params = new URLSearchParams();
    params.set("page", String(patch.page ?? query.page));
    if (query.q) params.set("q", query.q);
    if (query.status) params.set("status", query.status);
    if (query.type) params.set("type", query.type);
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
          placeholder="Search customers…"
          className="h-9 w-56 rounded-md border border-zinc-200 bg-white px-3 text-sm focus:border-zinc-400 focus:outline-none dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
        />
        <select
          name="status"
          defaultValue={query.status ?? ""}
          className="h-9 rounded-md border border-zinc-200 bg-white px-2 text-sm dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
        >
          <option value="">All statuses</option>
          {CUSTOMER_STATUSES.map((s) => (
            <option key={s} value={s}>
              {statusLabel(s)}
            </option>
          ))}
        </select>
        <select
          name="type"
          defaultValue={query.type ?? ""}
          className="h-9 rounded-md border border-zinc-200 bg-white px-2 text-sm dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
        >
          <option value="">All types</option>
          {CUSTOMER_TYPES.map((t) => (
            <option key={t} value={t}>
              {t === "company" ? "Company" : "Individual"}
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
              <th className="px-4 py-3 font-medium">Name</th>
              <th className="px-4 py-3 font-medium">Type</th>
              <th className="px-4 py-3 font-medium">Status</th>
              <th className="px-4 py-3 font-medium">Contact</th>
              <th className="px-4 py-3 font-medium">Contacts</th>
              <th className="px-4 py-3 font-medium">Created</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
            {result.items.map((customer) => (
              <tr key={customer.id} className="hover:bg-zinc-50 dark:hover:bg-zinc-800/60">
                <td className="px-4 py-3">
                  <Link
                    href={`/customers/${customer.id}`}
                    className="font-medium text-zinc-900 hover:underline dark:text-zinc-100"
                  >
                    {customer.name}
                  </Link>
                  {customer.industry ? (
                    <p className="text-xs text-zinc-500 dark:text-zinc-400">{customer.industry}</p>
                  ) : null}
                </td>
                <td className="px-4 py-3">
                  <CustomerTypeBadge type={customer.type} />
                </td>
                <td className="px-4 py-3">
                  <CustomerStatusBadge status={customer.status} />
                </td>
                <td className="px-4 py-3 text-zinc-600 dark:text-zinc-300">
                  {customer.email ?? customer.phone ?? "—"}
                </td>
                <td className="px-4 py-3 text-zinc-600 dark:text-zinc-300">{customer._count.contacts}</td>
                <td className="px-4 py-3 text-zinc-600 dark:text-zinc-300">{formatCustomerDate(customer.createdAt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {result.items.length === 0 ? (
        <p className="text-sm text-zinc-500 dark:text-zinc-400">No customers match your filters.</p>
      ) : null}

      <div className="flex items-center justify-between text-sm text-zinc-500 dark:text-zinc-400">
        <span>
          {result.total} customer{result.total === 1 ? "" : "s"} · page {result.page} of{" "}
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

export default async function CustomersPage({
  searchParams,
}: {
  searchParams: Promise<Search>;
}) {
  const user = await requirePermission("customers.view");
  const sp = await searchParams;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold tracking-tight">Customers</h2>
          <p className="text-sm text-zinc-500 dark:text-zinc-400">Companies, contacts, and account history</p>
        </div>
        <div className="flex items-center gap-2">
          <Link href="/customers/new" className={cn(buttonVariants({ size: "sm" }))}>
            New customer
          </Link>
        </div>
      </div>

      <Suspense fallback={<CustomersTableSkeleton />}>
        <CustomersList searchParams={sp} scope={user} />
      </Suspense>
    </div>
  );
}
