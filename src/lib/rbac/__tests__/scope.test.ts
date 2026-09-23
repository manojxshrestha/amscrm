import { describe, expect, it } from "vitest";
import { applyScope, canViewAll, ownershipScopeClause, toScope } from "@/lib/rbac/scope";
import { ROLE_SEEDS } from "../../../../prisma/role-seeds";
import type { Principal } from "@/lib/rbac/check";
import { hasPermission } from "@/lib/rbac/check";

function principal(roleName: string): Principal {
  const role = ROLE_SEEDS.find((r) => r.name === roleName);
  if (!role) throw new Error(`missing role ${roleName}`);
  return { permissions: role.permissions, isActive: true };
}

function actorFor(roleName: string, id = "user-1") {
  const role = principal(roleName);
  return { id, permissions: role.permissions as string[], isActive: true };
}

describe("canViewAll", () => {
  it("grants view.all to sales_manager and super_admin", () => {
    expect(canViewAll(actorFor("sales_manager"), "leads")).toBe(true);
    expect(canViewAll(actorFor("super_admin"), "orders")).toBe(true);
    expect(canViewAll(actorFor("operations"), "orders")).toBe(true);
    expect(canViewAll(actorFor("read_only"), "tickets")).toBe(true);
  });

  it("denies view.all to sales_staff and employee", () => {
    expect(canViewAll(actorFor("sales_staff"), "leads")).toBe(false);
    expect(canViewAll(actorFor("sales_staff"), "customers")).toBe(false);
    expect(canViewAll(actorFor("employee"), "tasks")).toBe(false);
  });

  it("denies when inactive or missing permissions", () => {
    expect(canViewAll({ id: "u", permissions: ["leads.view.all"], isActive: false }, "leads")).toBe(false);
    expect(canViewAll({ id: "u" }, "leads")).toBe(false);
    expect(canViewAll(null, "leads")).toBe(false);
  });
});

describe("ownershipScopeClause", () => {
  it("includes owner for leads", () => {
    const clause = ownershipScopeClause("u1", "leads") as unknown as { OR: object[] };
    expect(clause.OR).toEqual([
      { assignedToId: "u1" },
      { ownerId: "u1" },
      { createdById: "u1" },
    ]);
  });

  it("does not include owner for customers", () => {
    const clause = ownershipScopeClause("u1", "customers") as unknown as { OR: object[] };
    expect(clause.OR).toEqual([{ assignedToId: "u1" }, { createdById: "u1" }]);
  });
});

describe("applyScope", () => {
  const base = { id: "lead-1", deletedAt: null };

  it("returns original where for view.all holders", () => {
    const where = applyScope(base, actorFor("sales_manager"), "leads");
    expect(where).toEqual(base);
  });

  it("returns original where when scope is omitted (internal trusted call)", () => {
    expect(applyScope(base, undefined, "leads")).toEqual(base);
  });

  it("wraps where with AND ownership filter for scoped users", () => {
    const where = applyScope(base, actorFor("sales_staff", "user-a"), "leads") as unknown as {
      AND: unknown[];
    };
    expect(where.AND).toHaveLength(2);
    expect(where.AND[0]).toEqual(base);
    expect(where.AND[1]).toEqual({
      OR: [
        { assignedToId: "user-a" },
        { ownerId: "user-a" },
        { createdById: "user-a" },
      ],
    });
  });
});

describe("toScope", () => {
  it("normalizes actor", () => {
    expect(toScope({ id: "u1" })).toEqual({
      id: "u1",
      permissions: [],
      isActive: undefined,
    });
  });
});

describe("role seeds grant view.all consistently with permissions", () => {
  it("every view.all in a role exists in catalog", () => {
    const codes = new Set<string>([
      "leads.view.all",
      "customers.view.all",
      "quotations.view.all",
      "orders.view.all",
      "tasks.view.all",
      "tickets.view.all",
    ]);
    for (const role of ROLE_SEEDS) {
      for (const p of role.permissions) {
        if (p.endsWith(".view.all")) {
          expect(codes.has(p), p).toBe(true);
        }
      }
    }
  });

  it("super_admin has all view.all", () => {
    const admin = principal("super_admin");
    for (const code of [
      "leads.view.all",
      "customers.view.all",
      "quotations.view.all",
      "orders.view.all",
      "tasks.view.all",
      "tickets.view.all",
    ]) {
      expect(hasPermission(admin, code), code).toBe(true);
    }
  });
});
