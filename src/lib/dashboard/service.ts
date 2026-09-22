import type { PermissionCode } from "@/lib/rbac/permissions";
import { hasPermission, type Principal } from "@/lib/rbac/check";
import { countFollowUpsDueToday, countOpenLeads } from "@/lib/leads/service";
import { countQuotesAwaitingResponse } from "@/lib/quotations/service";
import { countOrdersInProduction } from "@/lib/orders/service";
import { countPendingLeaveRequests } from "@/lib/staff/service";
import { countPendingTasks } from "@/lib/tasks/service";
import { countOpenTickets } from "@/lib/tickets/service";

export type DashboardWidgetStatus = "ok" | "empty" | "unavailable" | "forbidden";

export type DashboardWidget = {
  key: string;
  title: string;
  description: string;
  permission: PermissionCode;
  value: number | null;
  status: DashboardWidgetStatus;
  /** Shown when status is empty/unavailable */
  hint?: string;
  /** Later phase that fills real data */
  modulePhase?: string;
};

export type DashboardSummary = {
  generatedAt: string;
  user: {
    roles: string[];
    permissionCount: number;
  };
  widgets: DashboardWidget[];
  system: {
    environment: string;
    modulesReady: string[];
  };
};

type WidgetDefinition = {
  key: string;
  title: string;
  description: string;
  permission: PermissionCode;
  modulePhase?: string;
  /** Data provider — Phase 5+ modules plug in here */
  load?: () => Promise<number>;
};

/**
 * Widget catalog. CRM counters stay `unavailable` until their modules ship;
 * load() can be attached in later phases without changing the API shape.
 */
const WIDGET_DEFINITIONS: WidgetDefinition[] = [
  {
    key: "open_leads",
    title: "Open leads",
    description: "Active leads in the pipeline",
    permission: "leads.view",
    modulePhase: "Phase 5",
    load: () => countOpenLeads(),
  },
  {
    key: "followups_due",
    title: "Follow-ups due today",
    description: "Scheduled for today",
    permission: "leads.view",
    modulePhase: "Phase 5",
    load: () => countFollowUpsDueToday(),
  },
  {
    key: "quotes_awaiting",
    title: "Quotes awaiting response",
    description: "Sent quotations not yet answered",
    permission: "quotations.view",
    modulePhase: "Phase 8",
    load: () => countQuotesAwaitingResponse(),
  },
  {
    key: "orders_production",
    title: "Orders in production",
    description: "Currently in production",
    permission: "orders.view",
    modulePhase: "Phase 9",
    load: () => countOrdersInProduction(),
  },
  {
    key: "pending_leave",
    title: "Pending leave requests",
    description: "Awaiting manager decision",
    permission: "leave.view",
    modulePhase: "Phase 10",
    load: () => countPendingLeaveRequests(),
  },
  {
    key: "open_tickets",
    title: "Open tickets",
    description: "Unresolved customer/internal tickets",
    permission: "tickets.view",
    modulePhase: "Phase 11",
    load: () => countOpenTickets(),
  },
  {
    key: "pending_tasks",
    title: "Pending tasks",
    description: "Tasks not completed",
    permission: "tasks.view",
    modulePhase: "Phase 11",
    load: () => countPendingTasks(),
  },
];

export async function buildDashboardSummary(
  principal: Principal,
  meta: { roles: string[]; environment: string },
): Promise<DashboardSummary> {
  const widgets: DashboardWidget[] = [];

  for (const def of WIDGET_DEFINITIONS) {
    if (!hasPermission(principal, def.permission)) {
      widgets.push({
        key: def.key,
        title: def.title,
        description: def.description,
        permission: def.permission,
        value: null,
        status: "forbidden",
        hint: "You do not have permission to view this.",
      });
      continue;
    }

    if (!def.load) {
      widgets.push({
        key: def.key,
        title: def.title,
        description: def.description,
        permission: def.permission,
        value: null,
        status: "unavailable",
        hint: "Data arrives when this module ships.",
        modulePhase: def.modulePhase,
      });
      continue;
    }

    try {
      const value = await def.load();
      widgets.push({
        key: def.key,
        title: def.title,
        description: def.description,
        permission: def.permission,
        value,
        status: value === 0 ? "empty" : "ok",
        hint: value === 0 ? "Nothing yet." : undefined,
        modulePhase: def.modulePhase,
      });
    } catch {
      widgets.push({
        key: def.key,
        title: def.title,
        description: def.description,
        permission: def.permission,
        value: null,
        status: "empty",
        hint: "Could not load this widget.",
      });
    }
  }

  const modulesReady = [
    "auth",
    "rbac",
    "dashboard",
    "leads",
    "customers",
    "products",
    "quotations",
    "orders",
    "staff",
    "tasks",
    "tickets",
    "reports",
  ].concat(principal.permissions.includes("settings.manage") ? ["settings"] : []);

  return {
    generatedAt: new Date().toISOString(),
    user: {
      roles: meta.roles,
      permissionCount: new Set(
        principal.permissions.map((p) => (typeof p === "string" ? p : p.code)),
      ).size,
    },
    widgets,
    system: {
      environment: meta.environment,
      modulesReady,
    },
  };
}
