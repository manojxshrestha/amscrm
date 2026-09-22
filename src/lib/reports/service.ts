import "server-only";

import { prisma } from "@/lib/prisma";
import { ValidationError } from "@/lib/errors";
import type { PermissionCode } from "@/lib/rbac/permissions";
import type { ReportQuery } from "@/lib/reports/schemas";
import {
  REPORT_CATEGORIES,
  type ReportCategory,
  type ReportColumn,
  type ReportKey,
  type ReportRow,
} from "@/lib/reports/constants";

export type ReportDefinition = {
  key: ReportKey;
  title: string;
  description: string;
  category: ReportCategory;
  /** Module permission required in addition to reports.view */
  permission: PermissionCode;
  supportsDateRange: boolean;
  columns: ReportColumn[];
  load: (query: ReportQuery) => Promise<ReportRow[]>;
};

export type ReportMeta = Omit<ReportDefinition, "load">;

export type ReportRunResult = {
  report: ReportMeta;
  query: { dateFrom?: string; dateTo?: string };
  rows: ReportRow[];
  generatedAt: string;
};

/* ---------- helpers ---------- */

function validateRange(query: ReportQuery): void {
  if (query.dateFrom && query.dateTo && query.dateFrom > query.dateTo) {
    throw new ValidationError("dateFrom must be on or before dateTo");
  }
}

function createdAtRange(query: ReportQuery): { gte?: Date; lte?: Date } {
  return {
    ...(query.dateFrom && { gte: query.dateFrom }),
    ...(query.dateTo && { lte: query.dateTo }),
  };
}

function toDateOnlyRange(query: ReportQuery): { gte?: Date; lte?: Date } {
  const lte = query.dateTo ? new Date(query.dateTo.getTime() + 24 * 60 * 60 * 1000 - 1) : undefined;
  return {
    ...(query.dateFrom && { gte: query.dateFrom }),
    ...(lte && { lte }),
  };
}

function num(value: unknown): number {
  if (typeof value === "number") return value;
  if (value && typeof value === "object" && "toFixed" in value) {
    const n = Number((value as { toFixed: (n: number) => string }).toFixed(2));
    return Number.isFinite(n) ? n : 0;
  }
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
}

function groupCountToRows<T extends { key: string | null; _count: { _all: number } }>(
  items: T[],
  keyLabel = "key",
): ReportRow[] {
  return items.map((i) => ({
    [keyLabel]: i.key ?? "(none)",
    count: i._count._all,
  }));
}

/* ---------- report definitions ---------- */

const leadStatusReport: ReportDefinition = {
  key: "lead-status",
  title: "Leads by status",
  description: "Count of leads grouped by pipeline status",
  category: "sales",
  permission: "leads.view",
  supportsDateRange: true,
  columns: [
    { key: "status", label: "Status", type: "text" },
    { key: "count", label: "Leads", type: "number" },
  ],
  async load(query) {
    const items = await prisma.lead.groupBy({
      by: ["status"],
      where: { deletedAt: null, createdAt: createdAtRange(query) },
      _count: { _all: true },
      orderBy: { status: "asc" },
    });
    return groupCountToRows(items.map((i) => ({ key: i.status, _count: i._count })), "status");
  },
};

const leadConversionReport: ReportDefinition = {
  key: "lead-conversion",
  title: "Lead conversion",
  description: "Won vs lost vs open leads in the period",
  category: "sales",
  permission: "leads.view",
  supportsDateRange: true,
  columns: [
    { key: "outcome", label: "Outcome", type: "text" },
    { key: "count", label: "Leads", type: "number" },
  ],
  async load(query) {
    const range = createdAtRange(query);
    const [won, lost, open] = await Promise.all([
      prisma.lead.count({ where: { deletedAt: null, status: "won", createdAt: range } }),
      prisma.lead.count({ where: { deletedAt: null, status: "lost", createdAt: range } }),
      prisma.lead.count({
        where: { deletedAt: null, status: { notIn: ["won", "lost"] }, createdAt: range },
      }),
    ]);
    return [
      { outcome: "Won", count: won },
      { outcome: "Lost", count: lost },
      { outcome: "Open", count: open },
    ];
  },
};

const quoteStatusReport: ReportDefinition = {
  key: "quote-status",
  title: "Quotations by status",
  description: "Count of quotations grouped by status",
  category: "sales",
  permission: "quotations.view",
  supportsDateRange: true,
  columns: [
    { key: "status", label: "Status", type: "text" },
    { key: "count", label: "Quotations", type: "number" },
  ],
  async load(query) {
    const items = await prisma.quote.groupBy({
      by: ["status"],
      where: { deletedAt: null, createdAt: createdAtRange(query) },
      _count: { _all: true },
      orderBy: { status: "asc" },
    });
    return groupCountToRows(items.map((i) => ({ key: i.status, _count: i._count })), "status");
  },
};

const quoteConversionReport: ReportDefinition = {
  key: "quote-conversion",
  title: "Quotation conversion",
  description: "Accepted vs rejected vs still-open quotations in the period",
  category: "sales",
  permission: "quotations.view",
  supportsDateRange: true,
  columns: [
    { key: "outcome", label: "Outcome", type: "text" },
    { key: "count", label: "Quotations", type: "number" },
  ],
  async load(query) {
    const range = createdAtRange(query);
    const [accepted, rejected, open] = await Promise.all([
      prisma.quote.count({ where: { deletedAt: null, status: "accepted", createdAt: range } }),
      prisma.quote.count({ where: { deletedAt: null, status: "rejected", createdAt: range } }),
      prisma.quote.count({
        where: { deletedAt: null, status: { notIn: ["accepted", "rejected"] }, createdAt: range },
      }),
    ]);
    return [
      { outcome: "Accepted", count: accepted },
      { outcome: "Rejected", count: rejected },
      { outcome: "Open", count: open },
    ];
  },
};

const salesByCustomerReport: ReportDefinition = {
  key: "sales-by-customer",
  title: "Sales by customer",
  description: "Order totals grouped by customer (excludes cancelled)",
  category: "sales",
  permission: "orders.view",
  supportsDateRange: true,
  columns: [
    { key: "customer", label: "Customer", type: "text" },
    { key: "orders", label: "Orders", type: "number" },
    { key: "total", label: "Total (EUR)", type: "money" },
  ],
  async load(query) {
    const items = await prisma.order.groupBy({
      by: ["customerId"],
      where: { deletedAt: null, status: { not: "cancelled" }, createdAt: createdAtRange(query) },
      _count: { _all: true },
      _sum: { total: true },
    });
    const customers = await prisma.customer.findMany({
      where: { id: { in: items.map((i) => i.customerId) } },
      select: { id: true, name: true },
    });
    const nameById = new Map(customers.map((c) => [c.id, c.name]));
    return items
      .map((i) => ({
        customer: nameById.get(i.customerId) ?? "(unknown)",
        orders: i._count._all,
        total: num(i._sum.total),
      }))
      .sort((a, b) => b.total - a.total)
      .slice(0, 100);
  },
};

const salesByEmployeeReport: ReportDefinition = {
  key: "sales-by-employee",
  title: "Sales by employee",
  description: "Order totals grouped by assigned employee (excludes cancelled)",
  category: "sales",
  permission: "orders.view",
  supportsDateRange: true,
  columns: [
    { key: "employee", label: "Employee", type: "text" },
    { key: "orders", label: "Orders", type: "number" },
    { key: "total", label: "Total (EUR)", type: "money" },
  ],
  async load(query) {
    const items = await prisma.order.groupBy({
      by: ["assignedToId"],
      where: {
        deletedAt: null,
        status: { not: "cancelled" },
        assignedToId: { not: null },
        createdAt: createdAtRange(query),
      },
      _count: { _all: true },
      _sum: { total: true },
    });
    const users = await prisma.user.findMany({
      where: { id: { in: items.map((i) => i.assignedToId).filter((id): id is string => Boolean(id)) } },
      select: { id: true, name: true, email: true },
    });
    const nameById = new Map(users.map((u) => [u.id, u.name ?? u.email]));
    return items
      .map((i) => ({
        employee: (i.assignedToId && nameById.get(i.assignedToId)) || "(unassigned)",
        orders: i._count._all,
        total: num(i._sum.total),
      }))
      .sort((a, b) => b.total - a.total)
      .slice(0, 100);
  },
};

const salesByProductReport: ReportDefinition = {
  key: "sales-by-product",
  title: "Sales by product",
  description: "Order item line totals grouped by product",
  category: "sales",
  permission: "orders.view",
  supportsDateRange: true,
  columns: [
    { key: "product", label: "Product", type: "text" },
    { key: "quantity", label: "Quantity", type: "number" },
    { key: "total", label: "Total (EUR)", type: "money" },
  ],
  async load(query) {
    const items = await prisma.orderItem.groupBy({
      by: ["productId"],
      where: {
        product: { is: { deletedAt: null } },
        order: { deletedAt: null, status: { not: "cancelled" }, createdAt: createdAtRange(query) },
        productId: { not: null },
      },
      _sum: { quantity: true, lineTotal: true },
    });
    const products = await prisma.product.findMany({
      where: { id: { in: items.map((i) => i.productId).filter((id): id is string => Boolean(id)) } },
      select: { id: true, name: true, sku: true },
    });
    const nameById = new Map(products.map((p) => [p.id, `${p.name} (${p.sku})`]));
    return items
      .map((i) => ({
        product: (i.productId && nameById.get(i.productId)) || "(custom line)",
        quantity: num(i._sum.quantity),
        total: num(i._sum.lineTotal),
      }))
      .sort((a, b) => b.total - a.total)
      .slice(0, 100);
  },
};

const revenueSummaryReport: ReportDefinition = {
  key: "revenue-summary",
  title: "Revenue summary",
  description: "Totals for non-cancelled orders created in the period",
  category: "sales",
  permission: "orders.view",
  supportsDateRange: true,
  columns: [
    { key: "metric", label: "Metric", type: "text" },
    { key: "value", label: "Value", type: "money" },
  ],
  async load(query) {
    const agg = await prisma.order.aggregate({
      where: { deletedAt: null, status: { not: "cancelled" }, createdAt: createdAtRange(query) },
      _sum: { subtotal: true, discountTotal: true, taxTotal: true, total: true },
      _count: { _all: true },
    });
    return [
      { metric: "Orders", value: agg._count._all },
      { metric: "Subtotal (EUR)", value: num(agg._sum.subtotal) },
      { metric: "Discounts (EUR)", value: num(agg._sum.discountTotal) },
      { metric: "Tax (EUR)", value: num(agg._sum.taxTotal) },
      { metric: "Total (EUR)", value: num(agg._sum.total) },
    ];
  },
};

const orderStatusReport: ReportDefinition = {
  key: "order-status",
  title: "Orders by status",
  description: "Count of orders grouped by lifecycle status",
  category: "operations",
  permission: "orders.view",
  supportsDateRange: true,
  columns: [
    { key: "status", label: "Status", type: "text" },
    { key: "count", label: "Orders", type: "number" },
  ],
  async load(query) {
    const items = await prisma.order.groupBy({
      by: ["status"],
      where: { deletedAt: null, createdAt: createdAtRange(query) },
      _count: { _all: true },
      orderBy: { status: "asc" },
    });
    return groupCountToRows(items.map((i) => ({ key: i.status, _count: i._count })), "status");
  },
};

const delayedOrdersReport: ReportDefinition = {
  key: "delayed-orders",
  title: "Delayed orders",
  description: "Open orders whose required date has passed",
  category: "operations",
  permission: "orders.view",
  supportsDateRange: false,
  columns: [
    { key: "orderNumber", label: "Order", type: "text" },
    { key: "customer", label: "Customer", type: "text" },
    { key: "status", label: "Status", type: "text" },
    { key: "requiredDate", label: "Required by", type: "text" },
    { key: "total", label: "Total (EUR)", type: "money" },
  ],
  async load() {
    const now = new Date();
    const items = await prisma.order.findMany({
      where: {
        deletedAt: null,
        requiredDate: { lt: now },
        status: { notIn: ["delivered", "completed", "cancelled"] },
      },
      include: { customer: { select: { name: true } } },
      orderBy: { requiredDate: "asc" },
      take: 200,
    });
    return items.map((o) => ({
      orderNumber: o.orderNumber,
      customer: o.customer.name,
      status: o.status,
      requiredDate: o.requiredDate ? o.requiredDate.toISOString().slice(0, 10) : "—",
      total: num(o.total),
    }));
  },
};

const newCustomersReport: ReportDefinition = {
  key: "new-customers",
  title: "New customers",
  description: "Customers created in the period",
  category: "customers",
  permission: "customers.view",
  supportsDateRange: true,
  columns: [
    { key: "name", label: "Customer", type: "text" },
    { key: "type", label: "Type", type: "text" },
    { key: "status", label: "Status", type: "text" },
    { key: "createdAt", label: "Created", type: "text" },
  ],
  async load(query) {
    const items = await prisma.customer.findMany({
      where: { deletedAt: null, createdAt: createdAtRange(query) },
      select: { name: true, type: true, status: true, createdAt: true },
      orderBy: { createdAt: "desc" },
      take: 200,
    });
    return items.map((c) => ({
      name: c.name,
      type: c.type,
      status: c.status,
      createdAt: c.createdAt.toISOString().slice(0, 10),
    }));
  },
};

const customerActivityReport: ReportDefinition = {
  key: "customer-activity",
  title: "Customer activity",
  description: "Customers ranked by order count and value (all time)",
  category: "customers",
  permission: "customers.view",
  supportsDateRange: false,
  columns: [
    { key: "customer", label: "Customer", type: "text" },
    { key: "orders", label: "Orders", type: "number" },
    { key: "total", label: "Total (EUR)", type: "money" },
    { key: "lastOrder", label: "Last order", type: "text" },
  ],
  async load() {
    const orders = await prisma.order.findMany({
      where: { deletedAt: null, status: { not: "cancelled" } },
      select: { customerId: true, total: true, createdAt: true },
    });
    const customers = await prisma.customer.findMany({
      where: { id: { in: [...new Set(orders.map((o) => o.customerId))] } },
      select: { id: true, name: true },
    });
    const nameById = new Map(customers.map((c) => [c.id, c.name]));
    const byCustomer = new Map<string, { orders: number; total: number; last: Date }>();
    for (const o of orders) {
      const cur = byCustomer.get(o.customerId) ?? { orders: 0, total: 0, last: new Date(0) };
      cur.orders += 1;
      cur.total += num(o.total);
      if (o.createdAt > cur.last) cur.last = o.createdAt;
      byCustomer.set(o.customerId, cur);
    }
    return [...byCustomer.entries()]
      .map(([id, v]) => ({
        customer: nameById.get(id) ?? "(unknown)",
        orders: v.orders,
        total: v.total,
        lastOrder: v.last.toISOString().slice(0, 10),
      }))
      .sort((a, b) => b.orders - a.orders || b.total - a.total)
      .slice(0, 100);
  },
};

const attendanceSummaryReport: ReportDefinition = {
  key: "attendance-summary",
  title: "Attendance summary",
  description: "Attendance records by status with worked hours",
  category: "staff",
  permission: "attendance.view",
  supportsDateRange: true,
  columns: [
    { key: "status", label: "Status", type: "text" },
    { key: "count", label: "Records", type: "number" },
    { key: "hours", label: "Hours worked", type: "number" },
  ],
  async load(query) {
    const items = await prisma.attendance.groupBy({
      by: ["status"],
      where: { date: toDateOnlyRange(query) },
      _count: { _all: true },
      _sum: { workMinutes: true },
      orderBy: { status: "asc" },
    });
    return items.map((i) => ({
      status: i.status,
      count: i._count._all,
      hours: Math.round((num(i._sum.workMinutes) / 60) * 10) / 10,
    }));
  },
};

const leaveSummaryReport: ReportDefinition = {
  key: "leave-summary",
  title: "Leave summary",
  description: "Leave requests by status in the period",
  category: "staff",
  permission: "leave.view",
  supportsDateRange: true,
  columns: [
    { key: "status", label: "Status", type: "text" },
    { key: "count", label: "Requests", type: "number" },
  ],
  async load(query) {
    const items = await prisma.leaveRequest.groupBy({
      by: ["status"],
      where: { createdAt: createdAtRange(query) },
      _count: { _all: true },
      orderBy: { status: "asc" },
    });
    return groupCountToRows(items.map((i) => ({ key: i.status, _count: i._count })), "status");
  },
};

const taskSummaryReport: ReportDefinition = {
  key: "task-summary",
  title: "Task completion",
  description: "Tasks grouped by status",
  category: "staff",
  permission: "tasks.view",
  supportsDateRange: true,
  columns: [
    { key: "status", label: "Status", type: "text" },
    { key: "count", label: "Tasks", type: "number" },
  ],
  async load(query) {
    const items = await prisma.task.groupBy({
      by: ["status"],
      where: { deletedAt: null, createdAt: createdAtRange(query) },
      _count: { _all: true },
      orderBy: { status: "asc" },
    });
    return groupCountToRows(items.map((i) => ({ key: i.status, _count: i._count })), "status");
  },
};

const REPORTS: Record<ReportKey, ReportDefinition> = {
  "lead-status": leadStatusReport,
  "lead-conversion": leadConversionReport,
  "quote-status": quoteStatusReport,
  "quote-conversion": quoteConversionReport,
  "sales-by-customer": salesByCustomerReport,
  "sales-by-employee": salesByEmployeeReport,
  "sales-by-product": salesByProductReport,
  "revenue-summary": revenueSummaryReport,
  "order-status": orderStatusReport,
  "delayed-orders": delayedOrdersReport,
  "new-customers": newCustomersReport,
  "customer-activity": customerActivityReport,
  "attendance-summary": attendanceSummaryReport,
  "leave-summary": leaveSummaryReport,
  "task-summary": taskSummaryReport,
};

/* ---------- public API ---------- */

function toMeta(definition: ReportDefinition): ReportMeta {
  return {
    key: definition.key,
    title: definition.title,
    description: definition.description,
    category: definition.category,
    permission: definition.permission,
    supportsDateRange: definition.supportsDateRange,
    columns: definition.columns,
  };
}

export function getReportDefinition(key: string): ReportDefinition | null {
  return (REPORTS as Record<string, ReportDefinition>)[key] ?? null;
}

export function listReportDefinitions(): ReportMeta[] {
  return Object.values(REPORTS).map(toMeta);
}

export function listReportCategories(): ReportCategory[] {
  return [...REPORT_CATEGORIES];
}

export async function runReport(key: string, query: ReportQuery): Promise<ReportRunResult> {
  const definition = getReportDefinition(key);
  if (!definition) {
    throw new ValidationError(`Unknown report: ${key}`);
  }
  validateRange(query);

  const rows = await definition.load(query);

  return {
    report: toMeta(definition),
    query: {
      ...(query.dateFrom && { dateFrom: query.dateFrom.toISOString() }),
      ...(query.dateTo && { dateTo: query.dateTo.toISOString() }),
    },
    rows,
    generatedAt: new Date().toISOString(),
  };
}

/** Reports the given principal may run (reports.view + module permission). */
export function filterReportsForPermissions<T extends { permission: PermissionCode }>(
  reports: T[],
  permissions: string[],
): T[] {
  if (!permissions.includes("reports.view")) return [];
  return reports.filter((r) => permissions.includes(r.permission));
}
