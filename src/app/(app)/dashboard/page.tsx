import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { WidgetCard } from "@/components/dashboard/widget-card";
import { buildDashboardSummary } from "@/lib/dashboard/service";
import { toPrincipal, requireSessionUser } from "@/lib/rbac/session";

export default async function DashboardPage() {
  const user = await requireSessionUser();

  const summary = await buildDashboardSummary(
    toPrincipal(user),
    {
      roles: user.roles,
      environment: process.env.NODE_ENV ?? "development",
    },
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold tracking-tight">Dashboard</h2>
          <p className="text-sm text-zinc-500">
            Operational overview — widgets appear as modules ship.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {summary.user.roles.map((role) => (
            <Badge key={role} variant="secondary">
              {role}
            </Badge>
          ))}
          <Badge variant="outline" className="text-zinc-500">
            {summary.user.permissionCount} permissions
          </Badge>
        </div>
      </div>

      <section aria-label="Key metrics">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {summary.widgets.map((widget) => (
            <WidgetCard key={widget.key} widget={widget} />
          ))}
        </div>
      </section>

      <section aria-label="System" className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Modules live</CardTitle>
            <CardDescription>Foundation features available now</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex flex-wrap gap-2">
              {summary.system.modulesReady.map((mod) => (
                <Badge key={mod} variant="success">
                  {mod}
                </Badge>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Environment</CardTitle>
            <CardDescription>Runtime context for this session</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2 text-sm text-zinc-600">
            <div className="flex justify-between">
              <span>Environment</span>
              <span className="font-medium text-zinc-900">{summary.system.environment}</span>
            </div>
            <div className="flex justify-between">
              <span>Generated</span>
              <span className="font-medium text-zinc-900">
                {new Date(summary.generatedAt).toLocaleTimeString()}
              </span>
            </div>
            <div className="flex justify-between">
              <span>Health</span>
              <a
                href="/api/health"
                className="font-medium text-zinc-900 underline underline-offset-2"
              >
                /api/health
              </a>
            </div>
          </CardContent>
        </Card>
      </section>
    </div>
  );
}
