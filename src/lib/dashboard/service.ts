import type { PermissionCode } from "@/lib/rbac/permissions";
import { getPermissionCodes, hasPermission, type Principal } from "@/lib/rbac/check";
import type { ScopeActor } from "@/lib/rbac/scope";
import { applyScope } from "@/lib/rbac/scope";
import { countFollowUpsDueToday, countFollowUpsOverdue, countOpenLeads } from "@/lib/leads/service";
import { countQuotesAwaitingResponse, countOpenQuotes } from "@/lib/quotations/service";
import { countOrdersInProduction, countOpenOrders, countOrdersReadyForDelivery } from "@/lib/orders/service";
import { countPendingLeaveRequests, countActiveStaff } from "@/lib/staff/service";
import { countPendingTasks } from "@/lib/tasks/service";
import { countOpenTickets } from "@/lib/tickets/service";
import { countActiveCustomers } from "@/lib/customers/service";
import { prisma } from "@/lib/prisma";

export type DashboardWidgetStatus = "ok" | "empty" | "unavailable" | "forbidden";

export type DashboardWidget = {
  key: string;
  title: string;
  description: string;
  permission: PermissionCode;
  value: number | null;
  status: DashboardWidgetStatus;
  section: DashboardSection;
  /** Shown when status is empty/unavailable */
  hint?: string;
  /** Later phase that fills real data */
  modulePhase?: string;
};

export type DashboardSection =
  | "sales"
  | "operations"
  | "people"
  | "system";

export type DashboardSummary = {
  generatedAt: string;
  user: {
    roles: string[];
    permissionCount: number;
  };
  widgets: DashboardWidget[];
  sections: { key: DashboardSection; title: string; description: string }[];
  revenue: {
    monthTotal: number;
    monthOrders: number;
    currency: string;
    available: boolean;
  } | null;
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
  section: DashboardSection;
  modulePhase?: string;
  load?: (scope?: ScopeActor) => Promise<number>;
};

const WIDGET_DEFINITIONS: WidgetDefinition[] = [
  {
    key: "open_leads",
    title: "Open leads",
    description: "Active leads in the pipeline",
    permission: "leads.view",
    section: "sales",
    modulePhase: "Phase 5",
    load: (scope) => countOpenLeads(scope),
  },
  {
    key: "followups_due",
    title: "Follow-ups due today",
    description: "Scheduled for today",
    permission: "leads.view",
    section: "sales",
    modulePhase: "Phase 5",
    load: (scope) => countFollowUpsDueToday(undefined, scope),
  },
  {
    key: "followups_overdue",
    title: "Overdue follow-ups",
    description: "Pending follow-ups past their due date",
    permission: "leads.view",
    section: "sales",
    modulePhase: "Phase 5",
    load: (scope) => countFollowUpsOverdue(undefined, scope),
  },
  {
    key: "quotes_awaiting",
    title: "Quotes awaiting response",
    description: "Sent quotations not yet answered",
    permission: "quotations.view",
    section: "sales",
    modulePhase: "Phase 8",
    load: (scope) => countQuotesAwaitingResponse(scope),
  },
  {
    key: "open_quotes",
    title: "Open quotations",
    description: "Draft, sent, viewed, or in negotiation",
    permission: "quotations.view",
    section: "sales",
    modulePhase: "Phase 8",
    load: (scope) => countOpenQuotes(scope),
  },
  {
    key: "orders_production",
    title: "Orders in production",
    description: "Currently in production",
    permission: "orders.view",
    section: "operations",
    modulePhase: "Phase 9",
    load: (scope) => countOrdersInProduction(scope),
  },
  {
    key: "open_orders",
    title: "Open orders",
    description: "Orders not yet completed or cancelled",
    permission: "orders.view",
    section: "operations",
    modulePhase: "Phase 9",
    load: (scope) => countOpenOrders(scope),
  },
  {
    key: "orders_ready",
    title: "Orders ready for delivery",
    description: "Prepared and awaiting handover",
    permission: "orders.view",
    section: "operations",
    modulePhase: "Phase 9",
    load: (scope) => countOrdersReadyForDelivery(scope),
  },
  {
    key: "open_tickets",
    title: "Open tickets",
    description: "Unresolved customer/internal tickets",
    permission: "tickets.view",
    section: "operations",
    modulePhase: "Phase 11",
    load: (scope) => countOpenTickets(scope),
  },
  {
    key: "active_customers",
    title: "Active customers",
    description: "Customers currently active",
    permission: "customers.view",
    section: "sales",
    modulePhase: "Phase 6",
    load: (scope) => countActiveCustomers(scope),
  },
  {
    key: "pending_leave",
    title: "Pending leave requests",
    description: "Awaiting manager decision",
    permission: "leave.manage",
    section: "people",
    modulePhase: "Phase 10",
    load: () => countPendingLeaveRequests(),
  },
  {
    key: "active_staff",
    title: "Active staff",
    description: "Employed and active employees",
    permission: "staff.view",
    section: "people",
    modulePhase: "Phase 10",
    load: () => countActiveStaff(),
  },
  {
    key: "pending_tasks",
    title: "Pending tasks",
    description: "Tasks not completed",
    permission: "tasks.view",
    section: "people",
    modulePhase: "Phase 11",
    load: (scope) => countPendingTasks(scope),
  },
];

const SECTIONS: { key: DashboardSection; title: string; description: string }[] = [
  { key: "sales", title: "Sales", description: "Pipeline and revenue activity" },
  { key: "operations", title: "Operations", description: "Orders, production, and tickets" },
  { key: "people", title: "People", description: "Staff, leave, and tasks" },
  { key: "system", title: "System", description: "Environment and modules" },
];

async function loadMonthRevenue(
  principal: Principal,
  scope?: ScopeActor,
): Promise<DashboardSummary["revenue"]> {
  if (!hasPermission(principal, "orders.view")) return null;

  try {
    const now = new Date();
    const start = new Date(now.getFullYear(), now.getMonth(), 1);
    const end = new Date(now.getFullYear(), now.getMonth() + 1, 1);

    const baseWhere = {
      deletedAt: null,
      status: { not: "cancelled" },
      createdAt: { gte: start, lt: end },
    } as const;

    const agg = await prisma.order.aggregate({
      where: applyScope(baseWhere, scope, "orders"),
      _sum: { total: true },
      _count: { _all: true },
    });

    const total = Number(agg._sum.total ?? 0);
    return {
      monthTotal: Number.isFinite(total) ? total : 0,
      monthOrders: agg._count._all,
      currency: "EUR",
      available: true,
    };
  } catch {
    return {
      monthTotal: 0,
      monthOrders: 0,
      currency: "EUR",
      available: false,
    };
  }
}

export async function buildDashboardSummary(
  principal: Principal,
  meta: { roles: string[]; environment: string; userId?: string },
): Promise<DashboardSummary> {
  const widgets: DashboardWidget[] = [];
  const scope: ScopeActor | undefined = meta.userId
    ? {
        id: meta.userId,
        permissions: getPermissionCodes(principal),
        isActive: principal.isActive,
      }
    : undefined;

  for (const def of WIDGET_DEFINITIONS) {
    if (!hasPermission(principal, def.permission) || !principal.isActive) {
      widgets.push({
        key: def.key,
        title: def.title,
        description: def.description,
        permission: def.permission,
        section: def.section,
        value: null,
        status: "forbidden",
        hint: principal.isActive
          ? "You do not have permission to view this."
          : "Account inactive.",
      });
      continue;
    }

    if (!def.load) {
      widgets.push({
        key: def.key,
        title: def.title,
        description: def.description,
        permission: def.permission,
        section: def.section,
        value: null,
        status: "unavailable",
        hint: "Data arrives when this module ships.",
        modulePhase: def.modulePhase,
      });
      continue;
    }

    try {
      const value = await def.load(scope);
      widgets.push({
        key: def.key,
        title: def.title,
        description: def.description,
        permission: def.permission,
        section: def.section,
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
        section: def.section,
        value: null,
        status: "empty",
        hint: "Could not load this widget.",
      });
    }
  }

  const revenue = await loadMonthRevenue(principal, scope);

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
    sections: SECTIONS,
    revenue,
    system: {
      environment: meta.environment,
      modulesReady,
    },
  };
}
