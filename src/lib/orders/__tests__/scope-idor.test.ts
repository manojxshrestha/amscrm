import { beforeEach, describe, expect, it, vi } from "vitest";

const orderFindMany = vi.fn();
const orderCount = vi.fn();
const orderFindFirst = vi.fn();
const orderUpdate = vi.fn();
const orderItemDeleteMany = vi.fn();

vi.mock("@/lib/prisma", () => ({
  prisma: {
    order: {
      findMany: (...a: unknown[]) => orderFindMany(...a),
      count: (...a: unknown[]) => orderCount(...a),
      findFirst: (...a: unknown[]) => orderFindFirst(...a),
      update: (...a: unknown[]) => orderUpdate(...a),
    },
    orderItem: {
      deleteMany: (...a: unknown[]) => orderItemDeleteMany(...a),
    },
  },
}));

const auditRecord = vi.fn();
vi.mock("@/lib/audit/service", () => ({
  recordAudit: (...a: unknown[]) => auditRecord(...a),
}));

const notifyFn = vi.fn();
vi.mock("@/lib/notifications/service", () => ({
  notify: (...a: unknown[]) => notifyFn(...a),
}));

import { getOrder, listOrders, updateOrder } from "@/lib/orders/service";
import { NotFoundError } from "@/lib/errors";
import { listOrdersQuerySchema } from "@/lib/orders/schemas";
import { ROLE_SEEDS } from "../../../../prisma/role-seeds";

function scopeFor(roleName: string, id: string) {
  const role = ROLE_SEEDS.find((r) => r.name === roleName);
  if (!role) throw new Error(`missing role ${roleName}`);
  return { id, permissions: role.permissions, isActive: true };
}

const query = listOrdersQuerySchema.parse({});

beforeEach(() => {
  vi.clearAllMocks();
  orderCount.mockResolvedValue(0);
  orderFindMany.mockResolvedValue([]);
  orderFindFirst.mockResolvedValue(null);
});

describe("listOrders scoping", () => {
  it("scopes sales_staff", async () => {
    await listOrders(query, scopeFor("sales_staff", "staff-1"));
    const args = orderFindMany.mock.calls[0]?.[0] as { where: { AND: unknown[] } };
    expect(args.where.AND[1]).toEqual({
      OR: [{ assignedToId: "staff-1" }, { createdById: "staff-1" }],
    });
  });

  it("does not scope operations or sales_manager", async () => {
    await listOrders(query, scopeFor("operations", "ops-1"));
    expect((orderFindMany.mock.calls[0]?.[0] as { where: object }).where).not.toHaveProperty(
      "AND",
    );
    await listOrders(query, scopeFor("sales_manager", "mgr-1"));
    expect((orderFindMany.mock.calls[1]?.[0] as { where: object }).where).not.toHaveProperty(
      "AND",
    );
  });
});

describe("order IDOR", () => {
  it("getOrder throws NotFound when out of scope", async () => {
    orderFindFirst.mockResolvedValue(null);
    await expect(getOrder("o-1", scopeFor("sales_staff", "staff-1"))).rejects.toThrow(
      NotFoundError,
    );
  });

  it("updateOrder blocked when out of scope", async () => {
    orderFindFirst.mockResolvedValue(null);
    await expect(
      updateOrder("o-1", { notes: "x" }, scopeFor("sales_staff", "staff-1")),
    ).rejects.toThrow(NotFoundError);
    expect(orderUpdate).not.toHaveBeenCalled();
    expect(orderItemDeleteMany).not.toHaveBeenCalled();
  });
});
