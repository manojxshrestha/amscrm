import { beforeEach, describe, expect, it, vi } from "vitest";

const customerFindMany = vi.fn();
const customerCount = vi.fn();
const customerFindFirst = vi.fn();
const customerUpdate = vi.fn();

vi.mock("@/lib/prisma", () => ({
  prisma: {
    customer: {
      findMany: (...a: unknown[]) => customerFindMany(...a),
      count: (...a: unknown[]) => customerCount(...a),
      findFirst: (...a: unknown[]) => customerFindFirst(...a),
      update: (...a: unknown[]) => customerUpdate(...a),
    },
  },
}));

import { getCustomer, listCustomers, updateCustomer } from "@/lib/customers/service";
import { NotFoundError } from "@/lib/errors";
import { listCustomersQuerySchema } from "@/lib/customers/schemas";
import { ROLE_SEEDS } from "../../../../prisma/role-seeds";

function scopeFor(roleName: string, id: string) {
  const role = ROLE_SEEDS.find((r) => r.name === roleName);
  if (!role) throw new Error(`missing role ${roleName}`);
  return { id, permissions: role.permissions, isActive: true };
}

const query = listCustomersQuerySchema.parse({});

beforeEach(() => {
  vi.clearAllMocks();
  customerCount.mockResolvedValue(0);
  customerFindMany.mockResolvedValue([]);
  customerFindFirst.mockResolvedValue(null);
});

describe("listCustomers scoping", () => {
  it("scopes sales_staff", async () => {
    await listCustomers(query, scopeFor("sales_staff", "staff-1"));
    const args = customerFindMany.mock.calls[0]?.[0] as { where: { AND: unknown[] } };
    expect(args.where.AND[1]).toEqual({
      OR: [{ assignedToId: "staff-1" }, { createdById: "staff-1" }],
    });
  });

  it("does not scope sales_manager or operations", async () => {
    await listCustomers(query, scopeFor("sales_manager", "mgr-1"));
    expect((customerFindMany.mock.calls[0]?.[0] as { where: object }).where).not.toHaveProperty(
      "AND",
    );
    await listCustomers(query, scopeFor("operations", "ops-1"));
    expect((customerFindMany.mock.calls[1]?.[0] as { where: object }).where).not.toHaveProperty(
      "AND",
    );
  });
});

describe("customer IDOR", () => {
  it("getCustomer throws NotFound when out of scope", async () => {
    customerFindFirst.mockResolvedValue(null);
    await expect(getCustomer("c-1", scopeFor("sales_staff", "staff-1"))).rejects.toThrow(
      NotFoundError,
    );
  });

  it("updateCustomer blocked when out of scope", async () => {
    customerFindFirst.mockResolvedValue(null);
    await expect(
      updateCustomer("c-1", { notes: "x" }, scopeFor("sales_staff", "staff-1")),
    ).rejects.toThrow(NotFoundError);
    expect(customerUpdate).not.toHaveBeenCalled();
  });
});
