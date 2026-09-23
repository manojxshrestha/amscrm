import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import type { DashboardWidget } from "@/lib/dashboard/service";
import { formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";

function formatValue(widget: DashboardWidget): string {
  if (widget.value === null) return "—";
  return formatNumber(widget.value);
}

export function WidgetCard({ widget }: { widget: DashboardWidget }) {
  const muted =
    widget.status === "forbidden" ||
    widget.status === "unavailable" ||
    widget.status === "empty";

  return (
    <Card
      data-status={widget.status}
      data-widget={widget.key}
      className={cn(muted && "opacity-75")}
    >
      <CardHeader className="pb-2">
        <CardDescription>{widget.description}</CardDescription>
        <CardTitle className="text-sm font-medium dark:text-zinc-200">
          {widget.title}
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="flex items-end justify-between gap-2">
          <span
            className={cn(
              "text-3xl font-semibold tabular-nums",
              muted ? "text-zinc-300 dark:text-zinc-600" : "text-zinc-900 dark:text-zinc-50",
            )}
          >
            {formatValue(widget)}
          </span>
          {widget.modulePhase && widget.status === "unavailable" ? (
            <Badge variant="outline" className="text-zinc-400">
              {widget.modulePhase}
            </Badge>
          ) : null}
          {widget.status === "forbidden" ? (
            <Badge variant="outline" className="text-zinc-400">
              Restricted
            </Badge>
          ) : null}
        </div>
        {widget.hint && widget.status !== "ok" ? (
          <p className="mt-2 text-xs text-zinc-400 dark:text-zinc-500">{widget.hint}</p>
        ) : null}
      </CardContent>
    </Card>
  );
}

export function WidgetGridSkeleton({ count = 6 }: { count?: number }) {
  return (
    <div
      className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
      aria-busy="true"
      aria-label="Loading dashboard"
    >
      {Array.from({ length: count }).map((_, i) => (
        <Card key={i}>
          <CardHeader className="pb-2">
            <Skeleton className="h-3 w-24" />
            <Skeleton className="h-4 w-32" />
          </CardHeader>
          <CardContent>
            <Skeleton className="h-8 w-16" />
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

export function DashboardSkeleton() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Loading dashboard">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-2">
          <Skeleton className="h-6 w-32" />
          <Skeleton className="h-4 w-64" />
        </div>
        <Skeleton className="h-8 w-48" />
      </div>
      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <Skeleton className="h-4 w-28" />
          </CardHeader>
          <CardContent>
            <Skeleton className="h-12 w-40" />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <Skeleton className="h-4 w-32" />
          </CardHeader>
          <CardContent className="space-y-2">
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-3/4" />
          </CardContent>
        </Card>
      </div>
      <div className="space-y-3">
        <Skeleton className="h-5 w-24" />
        <WidgetGridSkeleton />
      </div>
    </div>
  );
}
