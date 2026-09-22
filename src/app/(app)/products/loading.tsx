import { ProductsTableSkeleton } from "@/components/products/products-skeleton";

export default function ProductsLoading() {
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="space-y-2">
          <div className="h-6 w-32 animate-pulse rounded bg-zinc-200" />
          <div className="h-4 w-64 animate-pulse rounded bg-zinc-100" />
        </div>
        <div className="h-8 w-28 animate-pulse rounded bg-zinc-200" />
      </div>
      <ProductsTableSkeleton />
    </div>
  );
}
