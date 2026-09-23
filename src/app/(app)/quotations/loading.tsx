import { QuotationsTableSkeleton } from "@/components/quotations/quotations-skeleton";

export default function QuotationsLoading() {
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="space-y-2">
          <div className="h-6 w-36 animate-pulse rounded bg-zinc-200 dark:bg-zinc-700" />
          <div className="h-4 w-72 animate-pulse rounded bg-zinc-100 dark:bg-zinc-800" />
        </div>
        <div className="h-8 w-32 animate-pulse rounded bg-zinc-200 dark:bg-zinc-700" />
      </div>
      <QuotationsTableSkeleton />
    </div>
  );
}
