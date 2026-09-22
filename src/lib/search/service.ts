import "server-only";
import { prisma } from "@/lib/prisma";
import { hasPermission, type Principal } from "@/lib/rbac/check";
import type { PermissionCode } from "@/lib/rbac/permissions";
import { isSearchType, type GlobalSearchQuery, type SearchType } from "@/lib/search/schemas";

export type SearchHit = {
  type: SearchType;
  id: string;
  title: string;
  subtitle: string | null;
  status: string | null;
  href: string;
  updatedAt: Date;
};

export type SearchResult = {
  query: string;
  hits: SearchHit[];
  counts: Partial<Record<SearchType, number>>;
};

type SearchTarget = {
  type: SearchType;
  permission: PermissionCode;
  href: (id: string) => string;
  run: (q: string, limit: number) => Promise<SearchHit[]>;
};

const targets: SearchTarget[] = [
  {
    type: "lead",
    permission: "leads.view",
    href: (id) => `/leads/${id}`,
    run: async (q, limit) => {
      const rows = await prisma.lead.findMany({
        where: {
          deletedAt: null,
          archivedAt: null,
          OR: [
            { title: { contains: q, mode: "insensitive" } },
            { contactName: { contains: q, mode: "insensitive" } },
            { company: { contains: q, mode: "insensitive" } },
            { email: { contains: q, mode: "insensitive" } },
            { phone: { contains: q, mode: "insensitive" } },
          ],
        },
        select: {
          id: true,
          title: true,
          status: true,
          company: true,
          contactName: true,
          updatedAt: true,
        },
        orderBy: { updatedAt: "desc" },
        take: limit,
      });
      return rows.map((r) => ({
        type: "lead" as const,
        id: r.id,
        title: r.title,
        subtitle: r.company ?? r.contactName,
        status: r.status,
        href: `/leads/${r.id}`,
        updatedAt: r.updatedAt,
      }));
    },
  },
  {
    type: "customer",
    permission: "customers.view",
    href: (id) => `/customers/${id}`,
    run: async (q, limit) => {
      const rows = await prisma.customer.findMany({
        where: {
          deletedAt: null,
          archivedAt: null,
          OR: [
            { name: { contains: q, mode: "insensitive" } },
            { email: { contains: q, mode: "insensitive" } },
            { phone: { contains: q, mode: "insensitive" } },
          ],
        },
        select: {
          id: true,
          name: true,
          status: true,
          email: true,
          updatedAt: true,
        },
        orderBy: { updatedAt: "desc" },
        take: limit,
      });
      return rows.map((r) => ({
        type: "customer" as const,
        id: r.id,
        title: r.name,
        subtitle: r.email,
        status: r.status,
        href: `/customers/${r.id}`,
        updatedAt: r.updatedAt,
      }));
    },
  },
  {
    type: "product",
    permission: "products.view",
    href: (id) => `/products/${id}`,
    run: async (q, limit) => {
      const rows = await prisma.product.findMany({
        where: {
          deletedAt: null,
          archivedAt: null,
          OR: [
            { name: { contains: q, mode: "insensitive" } },
            { sku: { contains: q, mode: "insensitive" } },
            { description: { contains: q, mode: "insensitive" } },
          ],
        },
        select: {
          id: true,
          name: true,
          sku: true,
          productType: true,
          updatedAt: true,
        },
        orderBy: { updatedAt: "desc" },
        take: limit,
      });
      return rows.map((r) => ({
        type: "product" as const,
        id: r.id,
        title: r.name,
        subtitle: r.sku,
        status: r.productType,
        href: `/products/${r.id}`,
        updatedAt: r.updatedAt,
      }));
    },
  },
  {
    type: "quotation",
    permission: "quotations.view",
    href: (id) => `/quotations/${id}`,
    run: async (q, limit) => {
      const rows = await prisma.quote.findMany({
        where: {
          deletedAt: null,
          archivedAt: null,
          OR: [
            { quoteNumber: { contains: q, mode: "insensitive" } },
            { customer: { name: { contains: q, mode: "insensitive" } } },
          ],
        },
        select: {
          id: true,
          quoteNumber: true,
          status: true,
          customer: { select: { name: true } },
          updatedAt: true,
        },
        orderBy: { updatedAt: "desc" },
        take: limit,
      });
      return rows.map((r) => ({
        type: "quotation" as const,
        id: r.id,
        title: r.quoteNumber,
        subtitle: r.customer?.name ?? null,
        status: r.status,
        href: `/quotations/${r.id}`,
        updatedAt: r.updatedAt,
      }));
    },
  },
  {
    type: "order",
    permission: "orders.view",
    href: (id) => `/orders/${id}`,
    run: async (q, limit) => {
      const rows = await prisma.order.findMany({
        where: {
          deletedAt: null,
          archivedAt: null,
          OR: [
            { orderNumber: { contains: q, mode: "insensitive" } },
            { customer: { name: { contains: q, mode: "insensitive" } } },
          ],
        },
        select: {
          id: true,
          orderNumber: true,
          status: true,
          customer: { select: { name: true } },
          updatedAt: true,
        },
        orderBy: { updatedAt: "desc" },
        take: limit,
      });
      return rows.map((r) => ({
        type: "order" as const,
        id: r.id,
        title: r.orderNumber,
        subtitle: r.customer?.name ?? null,
        status: r.status,
        href: `/orders/${r.id}`,
        updatedAt: r.updatedAt,
      }));
    },
  },
  {
    type: "task",
    permission: "tasks.view",
    href: (id) => `/tasks/${id}`,
    run: async (q, limit) => {
      const rows = await prisma.task.findMany({
        where: {
          deletedAt: null,
          OR: [
            { title: { contains: q, mode: "insensitive" } },
            { description: { contains: q, mode: "insensitive" } },
          ],
        },
        select: {
          id: true,
          title: true,
          status: true,
          priority: true,
          updatedAt: true,
        },
        orderBy: { updatedAt: "desc" },
        take: limit,
      });
      return rows.map((r) => ({
        type: "task" as const,
        id: r.id,
        title: r.title,
        subtitle: r.priority,
        status: r.status,
        href: `/tasks/${r.id}`,
        updatedAt: r.updatedAt,
      }));
    },
  },
  {
    type: "ticket",
    permission: "tickets.view",
    href: (id) => `/tickets/${id}`,
    run: async (q, limit) => {
      const rows = await prisma.ticket.findMany({
        where: {
          deletedAt: null,
          OR: [
            { ticketNumber: { contains: q, mode: "insensitive" } },
            { subject: { contains: q, mode: "insensitive" } },
          ],
        },
        select: {
          id: true,
          ticketNumber: true,
          subject: true,
          status: true,
          updatedAt: true,
        },
        orderBy: { updatedAt: "desc" },
        take: limit,
      });
      return rows.map((r) => ({
        type: "ticket" as const,
        id: r.id,
        title: r.subject,
        subtitle: r.ticketNumber,
        status: r.status,
        href: `/tickets/${r.id}`,
        updatedAt: r.updatedAt,
      }));
    },
  },
];

function parseRequestedTypes(raw: string | undefined): SearchType[] | null {
  if (!raw) return null;
  const parts = raw
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  const valid = parts.filter(isSearchType);
  return valid.length > 0 ? valid : null;
}

export async function globalSearch(
  query: GlobalSearchQuery,
  principal: Principal,
): Promise<SearchResult> {
  const requested = parseRequestedTypes(query.types);
  const active = targets.filter(
    (t) =>
      (!requested || requested.includes(t.type)) &&
      hasPermission(principal, t.permission),
  );

  const settled = await Promise.allSettled(
    active.map((t) => t.run(query.q, query.limit)),
  );

  const hits: SearchHit[] = [];
  const counts: Partial<Record<SearchType, number>> = {};

  settled.forEach((result, i) => {
    const target = active[i];
    if (result.status === "fulfilled") {
      counts[target.type] = result.value.length;
      hits.push(...result.value);
    } else {
      counts[target.type] = 0;
    }
  });

  hits.sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime());

  return { query: query.q, hits, counts };
}
