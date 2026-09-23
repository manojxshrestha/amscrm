import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { WidgetCard } from "@/components/dashboard/widget-card";
import { buildDashboardSummary, type DashboardSection } from "@/lib/dashboard/service";
import { formatCurrency, formatDateTime, formatNumber } from "@/lib/format";
import { hasPermission } from "@/lib/rbac/check";
import { toPrincipal, requireSessionUser } from "@/lib/rbac/session";
import { NAV_ITEMS } from "@/lib/nav";
import { cn } from "@/lib/utils";

const QUICK_ACTIONS = [
  { href: "/leads/new", label: "New lead", permission: "leads.create" },
  { href: "/quotations/new", label: "New quotation", permission: "quotations.create" },
  { href: "/orders/new", label: "New order", permission: "orders.create" },
  { href: "/customers/new", label: "New customer", permission: "customers.create" },
  { href: "/tasks/new", label: "New task", permission: "tasks.create" },
] as const;

export default async function DashboardPage() {
  const user = await requireSessionUser();
  const principal = toPrincipal(user);

  const summary = await buildDashboardSummary(principal, {
    roles: user.roles,
    environment: process.env.NODE_ENV ?? "development",
    userId: user.id,
  });

  const salesWidgets = summary.widgets.filter((w) => w.section === "sales");
  const opsWidgets = summary.widgets.filter((w) => w.section === "operations");
  const peopleWidgets = summary.widgets.filter(
    (w) => w.section === "people",
  );
  const quickActions = QUICK_ACTIONS.filter((a) =>
    hasPermission(principal, a.permission),
  );
  const sidebarLinks = NAV_ITEMS.filter(
    (item) => item.available && hasPermission(principal, item.permission),
  ).slice(0, 6);

  const sectionMeta: Record<
    DashboardSection,
    { title: string; description: string }
  > = {
    sales: {
      title: "Sales",
      description: "Pipeline, quotations, and revenue",
    },
    operations: {
      title: "Operations",
      description: "Orders, production, and support",
    },
    people: {
      title: "People",
      description: "Staff, leave, and tasks",
    },
    system: {
      title: "System",
      description: "Environment and modules",
    },
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold tracking-tight">Dashboard</h2>
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            AMS Box operational overview ·{" "}
            {formatDateTime(summary.generatedAt)}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {summary.user.roles.map((role) => (
            <Badge key={role} variant="secondary">
              {role}
            </Badge>
          ))}
          <Badge variant="outline" className="text-zinc-500 dark:text-zinc-400">
            {summary.user.permissionCount} permissions
          </Badge>
        </div>
      </div>

      {quickActions.length > 0 ? (
        <div className="flex flex-wrap items-center gap-2" aria-label="Quick actions">
          <span className="text-xs font-medium uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
            Quick actions
          </span>
          {quickActions.map((action) => (
            <Link
              key={action.href}
              href={action.href}
              className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
            >
              {action.label}
            </Link>
          ))}
        </div>
      ) : null}

      <section aria-label="Highlights" className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader className="pb-3">
            <CardTitle>Revenue this month</CardTitle>
            <CardDescription>
              Non-cancelled orders created this calendar month (EUR)
            </CardDescription>
          </CardHeader>
          <CardContent>
            {summary.revenue?.available ? (
              <div className="flex flex-wrap items-end gap-4">
                <span className="text-4xl font-semibold tabular-nums">
                  {formatCurrency(summary.revenue.monthTotal)}
                </span>
                <span className="pb-1 text-sm text-zinc-500 dark:text-zinc-400">
                  {formatNumber(summary.revenue.monthOrders)} order
                  {summary.revenue.monthOrders === 1 ? "" : "s"}
                </span>
              </div>
            ) : (
              <div className="space-y-2">
                <p className="text-4xl font-semibold tabular-nums text-zinc-300 dark:text-zinc-600">
                  —
                </p>
                <p className="text-sm text-zinc-500 dark:text-zinc-400">
                  {summary.revenue === null
                    ? "Requires order view permission."
                    : summary.revenue.available === false
                      ? "Could not load revenue."
                      : "No orders yet this month."}
                </p>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle>Jump to</CardTitle>
            <CardDescription>Modules you can open</CardDescription>
          </CardHeader>
          <CardContent>
            <ul className="space-y-1.5 text-sm">
              {sidebarLinks.map((item) => (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    className="text-zinc-700 underline-offset-2 hover:text-zinc-900 hover:underline dark:text-zinc-300 dark:hover:text-zinc-100"
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
              {sidebarLinks.length === 0 ? (
                <li className="text-zinc-500 dark:text-zinc-400">No modules available.</li>
              ) : null}
            </ul>
          </CardContent>
        </Card>
      </section>

      {(
        [
          ["sales", salesWidgets],
          ["operations", opsWidgets],
          ["people", peopleWidgets],
        ] as const
      ).map(([key, widgets]) =>
        widgets.length === 0 ? null : (
          <section key={key} aria-label={sectionMeta[key].title}>
            <div className="mb-3">
              <h3 className="text-sm font-semibold tracking-tight">
                {sectionMeta[key].title}
              </h3>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                {sectionMeta[key].description}
              </p>
            </div>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {widgets.map((widget) => (
                <WidgetCard key={widget.key} widget={widget} />
              ))}
            </div>
          </section>
        ),
      )}
    </div>
  );
}

