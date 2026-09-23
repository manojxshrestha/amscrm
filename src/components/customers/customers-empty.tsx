import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function CustomersEmptyState() {
  return (
    <div className="rounded-lg border border-dashed border-zinc-200 bg-white p-10 text-center dark:border-zinc-700 dark:bg-zinc-900">
      <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100">No customers yet</p>
      <p className="mx-auto mt-1 max-w-sm text-sm text-zinc-500 dark:text-zinc-400">
        Create your first customer to track companies, contacts, and history in one place.
      </p>
      <Link href="/customers/new" className={cn(buttonVariants(), "mt-4")}>
        New customer
      </Link>
    </div>
  );
}
