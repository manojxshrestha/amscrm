import { beforeEach, describe, expect, it, vi } from "vitest";

const roleFindMany = vi.fn();
const roleFindUnique = vi.fn();
const roleCreate = vi.fn();
const roleUpdate = vi.fn();
const roleDelete = vi.fn();
const roleCount = vi.fn();
const permissionFindMany = vi.fn();
const rolePermissionDeleteMany = vi.fn();
const rolePermissionCreateMany = vi.fn();
const transaction = vi.fn();

vi.mock("@/lib/prisma", () => ({
  prisma: {
    role: {
      findMany: (...a: unknown[]) => roleFindMany(...a),
      findUnique: (...a: unknown[]) => roleFindUnique(...a),
      create: (...a: unknown[]) => roleCreate(...a),
      update: (...a: unknown[]) => roleUpdate(...a),
      delete: (...a: unknown[]) => roleDelete(...a),
      count: (...a: unknown[]) => roleCount(...a),
    },
    permission: { findMany: (...a: unknown[]) => permissionFindMany(...a) },
    rolePermission: {
      deleteMany: (...a: unknown[]) => rolePermissionDeleteMany(...a),
      createMany: (...a: unknown[]) => rolePermissionCreateMany(...a),
    },
    $transaction: (...a: unknown[]) => transaction(...a),
  },
}));

const auditRecord = vi.fn();
vi.mock("@/lib/audit/service", () => ({
  recordAudit: (...a: unknown[]) => auditRecord(...a),
}));

import {
  createRole,
  deleteRole,
  listRoles,
  setRolePermissions,
  updateRole,
} from "@/lib/roles/service";

const actor = { id: "actor1", email: "admin@amsbox.local" };

function roleRow(overrides: Record<string, unknown> = {}) {
  return {
    id: "role1",
    name: "custom_role",
    description: "Custom",
    isSystem: false,
    createdAt: new Date("2026-01-01"),
    updatedAt: new Date("2026-01-01"),
    permissions: [
      { permission: { id: "p1", code: "leads.view", description: null } },
    ],
    _count: { users: 0 },
    ...overrides,
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  transaction.mockImplementation(async (fn: (tx: unknown) => Promise<unknown>) =>
    fn({
      role: {
        create: (...a: unknown[]) => roleCreate(...a),
        findUniqueOrThrow: (...a: unknown[]) => roleFindUnique(...a),
      },
      rolePermission: {
        deleteMany: (...a: unknown[]) => rolePermissionDeleteMany(...a),
        createMany: (...a: unknown[]) => rolePermissionCreateMany(...a),
      },
    }),
  );
});

describe("listRoles", () => {
  it("maps permission codes and user counts", async () => {
    roleFindMany.mockResolvedValue([roleRow()]);
    const roles = await listRoles();
    expect(roles[0]?.permissionCodes).toEqual(["leads.view"]);
    expect(roles[0]?.userCount).toBe(0);
  });
});

describe("createRole", () => {
  it("creates non-system role with permissions and audits", async () => {
    roleFindUnique.mockResolvedValueOnce(null);
    permissionFindMany.mockResolvedValue([{ id: "p1" }]);
    roleCreate.mockResolvedValue({ id: "role1", name: "custom_role", description: "Custom" });
    roleFindUnique.mockResolvedValueOnce(roleRow());

    const result = await createRole(
      { name: "Custom_Role", description: "Custom", permissionCodes: ["leads.view"] },
      actor,
    );
    expect(result.name).toBe("custom_role");
    expect(auditRecord).toHaveBeenCalledWith(
      expect.objectContaining({ action: "role.created" }),
    );
  });

  it("rejects duplicate name", async () => {
    roleFindUnique.mockResolvedValueOnce({ id: "existing" });
    await expect(createRole({ name: "dup_role", description: undefined }, actor)).rejects.toThrow(
      /already exists/i,
    );
  });
});

describe("setRolePermissions", () => {
  it("replaces permissions and audits permission.changed", async () => {
    roleFindUnique.mockResolvedValueOnce(roleRow());
    permissionFindMany.mockResolvedValue([{ id: "p1" }, { id: "p2" }]);
    roleFindUnique.mockResolvedValueOnce(roleRow());

    const result = await setRolePermissions(
      "role1",
      { permissionCodes: ["leads.view", "customers.view"] },
      actor,
    );
    expect(rolePermissionDeleteMany).toHaveBeenCalled();
    expect(auditRecord).toHaveBeenCalledWith(
      expect.objectContaining({ action: "permission.changed" }),
    );
    expect(result.permissionCodes).toContain("leads.view");
  });

  it("rejects unknown permission codes", async () => {
    roleFindUnique.mockResolvedValueOnce(roleRow());
    permissionFindMany.mockResolvedValue([]);
    await expect(
      setRolePermissions("role1", { permissionCodes: ["nope.nope" as never] }, actor),
    ).rejects.toThrow(/permission codes/i);
  });
});

describe("deleteRole", () => {
  it("refuses system roles", async () => {
    roleFindUnique.mockResolvedValueOnce(roleRow({ isSystem: true, _count: { users: 0 } }));
    await expect(deleteRole("role1", actor)).rejects.toThrow(/System roles/i);
  });

  it("refuses roles still assigned to users", async () => {
    roleFindUnique.mockResolvedValueOnce(roleRow({ _count: { users: 3 } }));
    await expect(deleteRole("role1", actor)).rejects.toThrow(/assigned to users/i);
  });

  it("deletes unused custom role", async () => {
    roleFindUnique.mockResolvedValueOnce(roleRow({ _count: { users: 0 } }));
    roleDelete.mockResolvedValue({});
    const result = await deleteRole("role1", actor);
    expect(result.ok).toBe(true);
    expect(auditRecord).toHaveBeenCalledWith(
      expect.objectContaining({ action: "role.deleted" }),
    );
  });
});

describe("updateRole", () => {
  it("updates description and audits", async () => {
    roleFindUnique.mockResolvedValueOnce(roleRow());
    roleUpdate.mockResolvedValue(roleRow({ description: "Updated" }));
    const result = await updateRole("role1", { description: "Updated" }, actor);
    expect(result.description).toBe("Updated");
    expect(auditRecord).toHaveBeenCalledWith(
      expect.objectContaining({ action: "role.updated" }),
    );
  });
});
