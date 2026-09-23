import Link from "next/link";

import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function ProductsEmptyState({ hasQuery = false }: { hasQuery?: boolean }) {
  if (hasQuery) {
    return (
      <div className="rounded-lg border border-dashed border-zinc-300 bg-white px-6 py-12 text-center dark:border-zinc-700 dark:bg-zinc-900">
        <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100">No products match your filters</p>
        <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">Try adjusting search or filter criteria.</p>
      </div>
    );
  }

  return (
    <div className="rounded-lg border border-dashed border-zinc-300 bg-white px-6 py-12 text-center dark:border-zinc-700 dark:bg-zinc-900">
      <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100">No products yet</p>
      <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
        Add your first product to the catalogue — custom-made or off-the-shelf.
      </p>
      <Link href="/products/new" className={cn(buttonVariants({ size: "sm" }), "mt-4")}>
        New product
      </Link>
    </div>
  );
}
