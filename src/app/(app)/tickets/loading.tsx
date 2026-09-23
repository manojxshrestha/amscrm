import { WorkTableSkeleton } from "@/components/work/skeleton";

export default function TicketsLoading() {
  return (
    <div className="space-y-6">
      <div className="h-7 w-32 animate-pulse rounded bg-zinc-100 dark:bg-zinc-800" />
      <WorkTableSkeleton />
    </div>
  );
}
