import { beforeEach, describe, expect, it, vi } from "vitest";

const leadFindMany = vi.fn();
const customerFindMany = vi.fn();
const productFindMany = vi.fn();
const quoteFindMany = vi.fn();
const orderFindMany = vi.fn();
const taskFindMany = vi.fn();
const ticketFindMany = vi.fn();

vi.mock("@/lib/prisma", () => ({
  prisma: {
    lead: { findMany: (...args: unknown[]) => leadFindMany(...args) },
    customer: { findMany: (...args: unknown[]) => customerFindMany(...args) },
    product: { findMany: (...args: unknown[]) => productFindMany(...args) },
    quote: { findMany: (...args: unknown[]) => quoteFindMany(...args) },
    order: { findMany: (...args: unknown[]) => orderFindMany(...args) },
    task: { findMany: (...args: unknown[]) => taskFindMany(...args) },
    ticket: { findMany: (...args: unknown[]) => ticketFindMany(...args) },
  },
}));

import { globalSearch } from "@/lib/search/service";
import type { Principal } from "@/lib/rbac/check";

const now = new Date("2026-01-15T10:00:00Z");
const earlier = new Date("2026-01-10T10:00:00Z");

const allPerms: Principal = {
  permissions: [
    "leads.view",
    "customers.view",
    "products.view",
    "quotations.view",
    "orders.view",
    "tasks.view",
    "tickets.view",
  ],
  isActive: true,
};

const leadsOnly: Principal = { permissions: ["leads.view"], isActive: true };
const inactive: Principal = { permissions: ["leads.view"], isActive: false };

const query = { q: "box", limit: 5 } as const;

beforeEach(() => {
  vi.clearAllMocks();
  leadFindMany.mockResolvedValue([]);
  customerFindMany.mockResolvedValue([]);
  productFindMany.mockResolvedValue([]);
  quoteFindMany.mockResolvedValue([]);
  orderFindMany.mockResolvedValue([]);
  taskFindMany.mockResolvedValue([]);
  ticketFindMany.mockResolvedValue([]);
});

describe("globalSearch", () => {
  it("only queries modules the principal can view (permission gating)", async () => {
    const result = await globalSearch(query, leadsOnly);

    expect(leadFindMany).toHaveBeenCalledTimes(1);
    expect(customerFindMany).not.toHaveBeenCalled();
    expect(productFindMany).not.toHaveBeenCalled();
    expect(quoteFindMany).not.toHaveBeenCalled();
    expect(orderFindMany).not.toHaveBeenCalled();
    expect(taskFindMany).not.toHaveBeenCalled();
    expect(ticketFindMany).not.toHaveBeenCalled();
    expect(result.hits).toEqual([]);
    expect(result.counts).toEqual({ lead: 0 });
  });

  it("never queries anything for an inactive principal", async () => {
    const result = await globalSearch(query, inactive);

    expect(leadFindMany).not.toHaveBeenCalled();
    expect(result.hits).toEqual([]);
    expect(result.counts).toEqual({});
  });

  it("queries all permitted modules and merges hits sorted by updatedAt desc", async () => {
    leadFindMany.mockResolvedValueOnce([
      {
        id: "l1",
        title: "Corrugated boxes",
        status: "new",
        company: "Acme",
        contactName: null,
        updatedAt: earlier,
      },
    ]);
    customerFindMany.mockResolvedValueOnce([
      {
        id: "c1",
        name: "Acme Ltd",
        status: "active",
        email: "a@acme.com",
        updatedAt: now,
      },
    ]);

    const result = await globalSearch(query, allPerms);

    expect(leadFindMany).toHaveBeenCalledTimes(1);
    expect(customerFindMany).toHaveBeenCalledTimes(1);
    expect(quoteFindMany).toHaveBeenCalledTimes(1);
    expect(orderFindMany).toHaveBeenCalledTimes(1);
    expect(taskFindMany).toHaveBeenCalledTimes(1);
    expect(ticketFindMany).toHaveBeenCalledTimes(1);
    expect(productFindMany).toHaveBeenCalledTimes(1);

    expect(result.hits).toHaveLength(2);
    expect(result.hits[0]?.type).toBe("customer");
    expect(result.hits[1]?.type).toBe("lead");
    expect(result.counts).toEqual({
      lead: 1,
      customer: 1,
      product: 0,
      quotation: 0,
      order: 0,
      task: 0,
      ticket: 0,
    });
  });

  it("passes soft-delete filters and the search term to prisma", async () => {
    await globalSearch(query, leadsOnly);

    const args = leadFindMany.mock.calls[0]?.[0] as {
      where: {
        deletedAt: null;
        archivedAt: null;
        OR: Array<Record<string, { contains?: string; mode?: string }>>;
      };
      take: number;
    };
    expect(args.where.deletedAt).toBeNull();
    expect(args.where.archivedAt).toBeNull();
    expect(args.take).toBe(5);
    const contains = args.where.OR.map((clause) => Object.values(clause)[0]);
    expect(contains.some((c) => c?.contains === "box" && c.mode === "insensitive")).toBe(true);
  });

  it("restricts to requested types when types param is provided", async () => {
    await globalSearch({ ...query, types: "lead,ticket" }, allPerms);

    expect(leadFindMany).toHaveBeenCalledTimes(1);
    expect(ticketFindMany).toHaveBeenCalledTimes(1);
    expect(customerFindMany).not.toHaveBeenCalled();
    expect(quoteFindMany).not.toHaveBeenCalled();
  });

  it("falls back to all types when types param is invalid", async () => {
    await globalSearch({ ...query, types: "nope" }, allPerms);

    expect(leadFindMany).toHaveBeenCalledTimes(1);
    expect(customerFindMany).toHaveBeenCalledTimes(1);
  });

  it("still returns hits from healthy modules when one query fails", async () => {
    leadFindMany.mockRejectedValueOnce(new Error("db down"));
    customerFindMany.mockResolvedValueOnce([
      { id: "c1", name: "Acme", status: "active", email: null, updatedAt: now },
    ]);

    const result = await globalSearch(query, allPerms);

    expect(result.hits).toHaveLength(1);
    expect(result.hits[0]?.type).toBe("customer");
    expect(result.counts.lead).toBe(0);
    expect(result.counts.customer).toBe(1);
  });

  it("maps quotation hits with customer name and detail href", async () => {
    quoteFindMany.mockResolvedValueOnce([
      {
        id: "q1",
        quoteNumber: "Q-0001",
        status: "sent",
        customer: { name: "Acme" },
        updatedAt: now,
      },
    ]);

    const result = await globalSearch(query, allPerms);
    const hit = result.hits.find((h) => h.type === "quotation");

    expect(hit).toMatchObject({
      id: "q1",
      title: "Q-0001",
      subtitle: "Acme",
      status: "sent",
      href: "/quotations/q1",
    });
  });

  it("maps order, task and ticket hrefs correctly", async () => {
    orderFindMany.mockResolvedValueOnce([
      { id: "o1", orderNumber: "ORD-1", status: "new", customer: { name: "B" }, updatedAt: now },
    ]);
    taskFindMany.mockResolvedValueOnce([
      { id: "t1", title: "Call", status: "todo", priority: "high", updatedAt: now },
    ]);
    ticketFindMany.mockResolvedValueOnce([
      { id: "k1", ticketNumber: "TK-1", subject: "Damaged box", status: "open", updatedAt: now },
    ]);

    const result = await globalSearch(query, allPerms);

    expect(result.hits.find((h) => h.type === "order")?.href).toBe("/orders/o1");
    expect(result.hits.find((h) => h.type === "task")?.href).toBe("/tasks/t1");
    expect(result.hits.find((h) => h.type === "ticket")?.href).toBe("/tickets/k1");
    expect(result.hits.find((h) => h.type === "ticket")?.title).toBe("Damaged box");
    expect(result.hits.find((h) => h.type === "ticket")?.subtitle).toBe("TK-1");
  });

  it("respects the per-module limit", async () => {
    await globalSearch({ ...query, limit: 2 }, leadsOnly);
    const args = leadFindMany.mock.calls[0]?.[0] as { take: number };
    expect(args.take).toBe(2);
  });
});
