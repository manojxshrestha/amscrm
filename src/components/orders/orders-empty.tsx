import Link from "next/link";

import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function OrdersEmptyState({ hasQuery = false }: { hasQuery?: boolean }) {
  if (hasQuery) {
    return (
      <div className="rounded-lg border border-dashed border-zinc-300 bg-white px-6 py-12 text-center">
        <p className="text-sm font-medium text-zinc-900">No orders match your filters</p>
        <p className="mt-1 text-sm text-zinc-500">Try adjusting search or filter criteria.</p>
      </div>
    );
  }

  return (
    <div className="rounded-lg border border-dashed border-zinc-300 bg-white px-6 py-12 text-center">
      <p className="text-sm font-medium text-zinc-900">No orders yet</p>
      <p className="mt-1 text-sm text-zinc-500">
        Create an order directly or convert an accepted quotation.
      </p>
      <Link href="/orders/new" className={cn(buttonVariants({ size: "sm" }), "mt-4")}>
        New order
      </Link>
    </div>
  );
}
