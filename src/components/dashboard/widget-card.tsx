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
import { cn } from "@/lib/utils";

function formatValue(widget: DashboardWidget): string {
  if (widget.value === null) return "—";
  return String(widget.value);
}

export function WidgetCard({ widget }: { widget: DashboardWidget }) {
  const muted =
    widget.status === "forbidden" ||
    widget.status === "unavailable" ||
    widget.status === "empty";

  return (
    <Card
      data-status={widget.status}
      className={cn(muted && "opacity-75")}
    >
      <CardHeader className="pb-2">
        <CardDescription>{widget.description}</CardDescription>
        <CardTitle className="text-sm font-medium text-zinc-700">{widget.title}</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="flex items-end justify-between gap-2">
          <span
            className={cn(
              "text-3xl font-semibold tabular-nums",
              muted ? "text-zinc-300" : "text-zinc-900",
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
          <p className="mt-2 text-xs text-zinc-400">{widget.hint}</p>
        ) : null}
      </CardContent>
    </Card>
  );
}

export function WidgetGridSkeleton({ count = 6 }: { count?: number }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" aria-busy="true" aria-label="Loading dashboard">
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
