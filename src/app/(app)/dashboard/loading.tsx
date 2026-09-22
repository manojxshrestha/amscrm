import { WidgetGridSkeleton } from "@/components/dashboard/widget-card";

export default function DashboardLoading() {
  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <div className="h-6 w-32 animate-pulse rounded bg-zinc-200" />
        <div className="h-4 w-64 animate-pulse rounded bg-zinc-100" />
      </div>
      <WidgetGridSkeleton />
    </div>
  );
}
