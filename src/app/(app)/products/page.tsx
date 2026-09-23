import Link from "next/link";
import { Suspense } from "react";

import { requirePermission } from "@/lib/rbac/session";
import { listProducts } from "@/lib/products/service";
import { listCategories } from "@/lib/products/service";
import { productListQuerySchema } from "@/lib/products/schemas";
import { PRODUCT_TYPES, PRODUCT_AVAILABILITY } from "@/lib/products/constants";
import {
  ActiveBadge,
  AvailabilityBadge,
  ProductTypeBadge,
  formatPrice,
  formatProductDate,
} from "@/components/products/badges";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { ProductsEmptyState } from "@/components/products/products-empty";
import { ProductsTableSkeleton } from "@/components/products/products-skeleton";

export const dynamic = "force-dynamic";

type Search = { [key: string]: string | string[] | undefined };

function first(v: string | string[] | undefined): string | undefined {
  return Array.isArray(v) ? v[0] : v;
}

async function ProductsList({ searchParams }: { searchParams: Search }) {
  const categories = await listCategories(true);

  const parsedQuery = productListQuerySchema.safeParse({
    page: first(searchParams.page) ?? "1",
    pageSize: first(searchParams.pageSize) ?? "20",
    q: first(searchParams.q) ?? undefined,
    productType: first(searchParams.productType) ?? undefined,
    categoryId: first(searchParams.categoryId) ?? undefined,
    availability: first(searchParams.availability) ?? undefined,
    status: first(searchParams.status) ?? "active",
    sort: first(searchParams.sort) ?? "createdAt",
    dir: first(searchParams.dir) ?? "desc",
  });

  const query = parsedQuery.success
    ? parsedQuery.data
    : productListQuerySchema.parse({});
  const result = await listProducts(query);

  if (result.items.length === 0 && !query.q && query.status === "active") {
    return <ProductsEmptyState />;
  }
  if (result.items.length === 0) {
    return <ProductsEmptyState hasQuery={!!query.q || query.status !== "active"} />;
  }

  const buildQuery = (patch: Record<string, string>) => {
    const params = new URLSearchParams();
    params.set("page", String(patch.page ?? query.page));
    params.set("status", query.status);
    if (query.q) params.set("q", query.q);
    if (query.productType) params.set("productType", query.productType);
    if (query.categoryId) params.set("categoryId", query.categoryId);
    if (query.availability) params.set("availability", query.availability);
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
          placeholder="Search products…"
          className="h-9 w-56 rounded-md border border-zinc-200 bg-white px-3 text-sm focus:border-zinc-400 focus:outline-none dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
        />
        <select
          name="productType"
          defaultValue={query.productType ?? ""}
          className="h-9 rounded-md border border-zinc-200 bg-white px-2 text-sm dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
        >
          <option value="">All types</option>
          {PRODUCT_TYPES.map((t) => (
            <option key={t.value} value={t.value}>
              {t.label}
            </option>
          ))}
        </select>
        <select
          name="categoryId"
          defaultValue={query.categoryId ?? ""}
          className="h-9 rounded-md border border-zinc-200 bg-white px-2 text-sm dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
        >
          <option value="">All categories</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        <select
          name="availability"
          defaultValue={query.availability ?? ""}
          className="h-9 rounded-md border border-zinc-200 bg-white px-2 text-sm dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
        >
          <option value="">All availability</option>
          {PRODUCT_AVAILABILITY.map((a) => (
            <option key={a.value} value={a.value}>
              {a.label}
            </option>
          ))}
        </select>
        <select
          name="status"
          defaultValue={query.status}
          className="h-9 rounded-md border border-zinc-200 bg-white px-2 text-sm dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
        >
          <option value="active">Active</option>
          <option value="archived">Archived</option>
          <option value="all">All</option>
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
              <th className="px-4 py-3 font-medium">SKU</th>
              <th className="px-4 py-3 font-medium">Name</th>
              <th className="px-4 py-3 font-medium">Type</th>
              <th className="px-4 py-3 font-medium">Category</th>
              <th className="px-4 py-3 font-medium">Availability</th>
              <th className="px-4 py-3 font-medium">Status</th>
              <th className="px-4 py-3 font-medium">Price</th>
              <th className="px-4 py-3 font-medium">Updated</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
            {result.items.map((product) => (
              <tr key={product.id} className="hover:bg-zinc-50 dark:hover:bg-zinc-800/60">
                <td className="px-4 py-3">
                  <code className="text-xs text-zinc-700 dark:text-zinc-300">{product.sku}</code>
                </td>
                <td className="px-4 py-3">
                  <Link
                    href={`/products/${product.id}`}
                    className="font-medium text-zinc-900 hover:underline dark:text-zinc-100"
                  >
                    {product.name}
                  </Link>
                  {product.material ? (
                    <p className="text-xs text-zinc-500 dark:text-zinc-400">{product.material}</p>
                  ) : null}
                </td>
                <td className="px-4 py-3">
                  <ProductTypeBadge type={product.productType} />
                </td>
                <td className="px-4 py-3 text-zinc-600 dark:text-zinc-300">
                  {product.category?.name ?? "—"}
                </td>
                <td className="px-4 py-3">
                  <AvailabilityBadge value={product.availability} />
                </td>
                <td className="px-4 py-3">
                  <ActiveBadge
                    isActive={product.isActive}
                    archived={!!product.archivedAt}
                  />
                </td>
                <td className="px-4 py-3 text-zinc-600 dark:text-zinc-300">
                  {formatPrice(product.priceEur as string | number | null, product.currency)}
                </td>
                <td className="px-4 py-3 text-zinc-600 dark:text-zinc-300">
                  {formatProductDate(product.updatedAt)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="flex items-center justify-between text-sm text-zinc-500 dark:text-zinc-400 dark:text-zinc-400">
        <span>
          {result.total} product{result.total === 1 ? "" : "s"} · page {result.page} of{" "}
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

export default async function ProductsPage({
  searchParams,
}: {
  searchParams: Promise<Search>;
}) {
  await requirePermission("products.view");
  const sp = await searchParams;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold tracking-tight">Products</h2>
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            Catalogue of custom-made and off-the-shelf packaging products
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link href="/products/new" className={cn(buttonVariants({ size: "sm" }))}>
            New product
          </Link>
        </div>
      </div>

      <Suspense fallback={<ProductsTableSkeleton />}>
        <ProductsList searchParams={sp} />
      </Suspense>
    </div>
  );
}
