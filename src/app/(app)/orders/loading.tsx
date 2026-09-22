import { OrdersTableSkeleton } from "@/components/orders/orders-skeleton";

export default function OrdersLoading() {
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="space-y-2">
          <div className="h-6 w-28 animate-pulse rounded bg-zinc-200" />
          <div className="h-4 w-64 animate-pulse rounded bg-zinc-100" />
        </div>
        <div className="h-8 w-28 animate-pulse rounded bg-zinc-200" />
      </div>
      <OrdersTableSkeleton />
    </div>
  );
}
