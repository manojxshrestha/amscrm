import { describe, expect, it } from "vitest";
import { ROLE_SEEDS } from "../../../../prisma/role-seeds";
import { PERMISSION_CODES, isPermissionCode } from "@/lib/rbac/permissions";
import { hasPermission, type Principal } from "@/lib/rbac/check";

function principalFor(roleName: string): Principal {
  const role = ROLE_SEEDS.find((r) => r.name === roleName);
  if (!role) throw new Error(`missing role ${roleName}`);
  return { permissions: role.permissions, isActive: true };
}

describe("role seeds", () => {
  it("only grants permissions that exist in the catalog", () => {
    for (const role of ROLE_SEEDS) {
      for (const code of role.permissions) {
        expect(isPermissionCode(code), `${role.name}: ${code}`).toBe(true);
      }
    }
  });

  it("has no duplicate permissions within a role", () => {
    for (const role of ROLE_SEEDS) {
      expect(new Set(role.permissions).size, role.name).toBe(
        role.permissions.length,
      );
    }
  });

  it("read_only role cannot write or manage anything", () => {
    const readOnly = principalFor("read_only");
    const writes = PERMISSION_CODES.filter(
      (c) => !c.endsWith(".view") && !c.endsWith(".view.all") && c !== "reports.export",
    );
    for (const code of writes) {
      expect(hasPermission(readOnly, code), code).toBe(false);
    }
    expect(hasPermission(readOnly, "users.manage")).toBe(false);
    expect(hasPermission(readOnly, "roles.manage")).toBe(false);
    expect(hasPermission(readOnly, "settings.manage")).toBe(false);
    expect(hasPermission(readOnly, "audit.view")).toBe(false);
  });

  it("employee role has no create/update/delete/admin permissions", () => {
    const employee = principalFor("employee");
    const dangerous = PERMISSION_CODES.filter(
      (c) =>
        /\.(create|update|delete|assign|manage|export)$/.test(c) ||
        c.endsWith("manage") ||
        /\.(approve|send)$/.test(c),
    ).filter((c) => !c.startsWith("attendance.") && !c.startsWith("leave."));
    for (const code of dangerous) {
      expect(hasPermission(employee, code), code).toBe(false);
    }
    expect(hasPermission(employee, "attendance.manage")).toBe(false);
    expect(hasPermission(employee, "leave.manage")).toBe(false);
    expect(hasPermission(employee, "leads.view")).toBe(false);
    expect(hasPermission(employee, "audit.view")).toBe(false);
  });

  it("only super_admin has settings.manage", () => {
    const holders = ROLE_SEEDS.filter((r) =>
      r.permissions.includes("settings.manage"),
    );
    expect(holders.map((r) => r.name)).toEqual(["super_admin"]);
  });

  it("admin has everything except settings.manage", () => {
    const admin = ROLE_SEEDS.find((r) => r.name === "admin");
    expect(admin).toBeDefined();
    expect(admin!.permissions).not.toContain("settings.manage");
    const missing = PERMISSION_CODES.filter(
      (c) => c !== "settings.manage" && !admin!.permissions.includes(c),
    );
    expect(missing).toEqual([]);
  });

  it("operations role cannot create or delete customers/leads", () => {
    const ops = principalFor("operations");
    expect(hasPermission(ops, "customers.create")).toBe(false);
    expect(hasPermission(ops, "leads.create")).toBe(false);
    expect(hasPermission(ops, "orders.status.update")).toBe(true);
  });

  it("sales_staff is scoped; sales_manager can view all sales records", () => {
    const staff = principalFor("sales_staff");
    const manager = principalFor("sales_manager");
    for (const domain of ["leads", "customers", "quotations", "orders", "tasks", "tickets"]) {
      expect(hasPermission(staff, `${domain}.view.all`), domain).toBe(false);
      expect(hasPermission(manager, `${domain}.view.all`), domain).toBe(true);
    }
  });

  it("employee sees only assigned/created tasks", () => {
    const employee = principalFor("employee");
    expect(hasPermission(employee, "tasks.view")).toBe(true);
    expect(hasPermission(employee, "tasks.view.all")).toBe(false);
  });

  it("read_only can view all scoped record types", () => {
    const readOnly = principalFor("read_only");
    for (const domain of ["leads", "customers", "quotations", "orders", "tasks", "tickets"]) {
      expect(hasPermission(readOnly, `${domain}.view.all`), domain).toBe(true);
    }
  });
});
