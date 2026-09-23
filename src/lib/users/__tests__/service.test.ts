import { beforeEach, describe, expect, it, vi } from "vitest";

const userFindUnique = vi.fn();
const userFindMany = vi.fn();
const userCount = vi.fn();
const userCreate = vi.fn();
const userUpdate = vi.fn();
const userRoleFindMany = vi.fn();
const userRoleDeleteMany = vi.fn();
const userRoleCreateMany = vi.fn();
const roleFindMany = vi.fn();
const roleCount = vi.fn();
const transaction = vi.fn();

vi.mock("@/lib/prisma", () => ({
  prisma: {
    user: {
      findUnique: (...a: unknown[]) => userFindUnique(...a),
      findMany: (...a: unknown[]) => userFindMany(...a),
      count: (...a: unknown[]) => userCount(...a),
      create: (...a: unknown[]) => userCreate(...a),
      update: (...a: unknown[]) => userUpdate(...a),
    },
    userRole: {
      findMany: (...a: unknown[]) => userRoleFindMany(...a),
      deleteMany: (...a: unknown[]) => userRoleDeleteMany(...a),
      createMany: (...a: unknown[]) => userRoleCreateMany(...a),
    },
    role: {
      findMany: (...a: unknown[]) => roleFindMany(...a),
      count: (...a: unknown[]) => roleCount(...a),
    },
    $transaction: (...a: unknown[]) => transaction(...a),
  },
}));

const auditRecord = vi.fn();
vi.mock("@/lib/audit/service", () => ({
  recordAudit: (...a: unknown[]) => auditRecord(...a),
}));

const hashPassword = vi.fn(async (_password: string) => "hashed");
vi.mock("@/lib/password", () => ({
  hashPassword: (password: string) => hashPassword(password),
}));

import {
  createUser,
  getUser,
  listUsers,
  resetUserPassword,
  updateUser,
} from "@/lib/users/service";

const actor = { id: "actor1", email: "admin@amsbox.local" };

function userRow(overrides: Record<string, unknown> = {}) {
  return {
    id: "u1",
    email: "user@amsbox.local",
    name: "User",
    isActive: true,
    createdAt: new Date("2026-01-01"),
    updatedAt: new Date("2026-01-01"),
    roles: [],
    staffProfile: null,
    ...overrides,
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  transaction.mockImplementation(async (fn: (tx: never) => Promise<unknown>) =>
    fn({
      user: { update: (...a: unknown[]) => userUpdate(...a) },
      userRole: {
        deleteMany: (...a: unknown[]) => userRoleDeleteMany(...a),
        createMany: (...a: unknown[]) => userRoleCreateMany(...a),
      },
    } as never),
  );
});

describe("listUsers", () => {
  it("returns paged users", async () => {
    userCount.mockResolvedValue(1);
    userFindMany.mockResolvedValue([userRow()]);
    const result = await listUsers({ page: 1, limit: 20, sort: "createdAt", dir: "desc" });
    expect(result.total).toBe(1);
    expect(result.items[0]?.email).toBe("user@amsbox.local");
    expect(result.items[0]?.roleNames).toEqual([]);
  });
});

describe("createUser", () => {
  it("creates user, hashes password, audits", async () => {
    userFindUnique.mockResolvedValueOnce(null);
    roleFindMany.mockResolvedValue([{ id: "r1" }]);
    userCreate.mockResolvedValue(userRow({ roles: [{ role: { id: "r1", name: "admin", description: null, isSystem: true } }] }));

    const result = await createUser(
      { email: "New@AMSBox.local", name: "New User", password: "super-secret-1", roleIds: ["r1"] },
      actor,
    );

    expect(hashPassword).toHaveBeenCalledWith("super-secret-1");
    expect(userCreate).toHaveBeenCalled();
    expect(auditRecord).toHaveBeenCalledWith(
      expect.objectContaining({ action: "user.created", entityType: "User" }),
    );
    expect(result.email).toBe("user@amsbox.local");
    expect(result.roleNames).toEqual(["admin"]);
  });

  it("rejects duplicate email", async () => {
    userFindUnique.mockResolvedValueOnce({ id: "existing" });
    await expect(
      createUser({ email: "dup@amsbox.local", name: undefined, password: "super-secret-1" }, actor),
    ).rejects.toThrow(/already exists/i);
  });

  it("rejects unknown roles", async () => {
    userFindUnique.mockResolvedValueOnce(null);
    roleFindMany.mockResolvedValue([]);
    await expect(
      createUser(
        { email: "a@b.com", name: undefined, password: "super-secret-1", roleIds: ["missing"] },
        actor,
      ),
    ).rejects.toThrow(/roles do not exist/i);
  });
});

describe("updateUser", () => {
  it("cannot deactivate self", async () => {
    userFindUnique.mockResolvedValueOnce(userRow());
    await expect(
      updateUser("actor1", { name: undefined, isActive: false }, actor),
    ).rejects.toThrow(/your own account/i);
  });

  it("cannot strip all roles from self", async () => {
    userFindUnique.mockResolvedValueOnce(userRow({ id: "actor1" }));
    userRoleFindMany.mockResolvedValueOnce([{ roleId: "r1" }]);
    roleFindMany.mockResolvedValue([]);
    await expect(
      updateUser("actor1", { name: undefined, roleIds: [] }, actor),
    ).rejects.toThrow(/all roles/i);
  });

  it("updates name and audits", async () => {
    userFindUnique.mockResolvedValueOnce(userRow());
    userUpdate.mockResolvedValue(userRow({ name: "Renamed" }));

    const result = await updateUser("u1", { name: "Renamed" }, actor);
    expect(result.name).toBe("Renamed");
    expect(auditRecord).toHaveBeenCalledWith(
      expect.objectContaining({ action: "user.updated" }),
    );
  });
});

describe("getUser / resetUserPassword", () => {
  it("throws when user missing", async () => {
    userFindUnique.mockResolvedValueOnce(null);
    await expect(getUser("missing")).rejects.toThrow(/not found/i);
  });

  it("resets password and audits", async () => {
    userFindUnique.mockResolvedValueOnce({ id: "u1", email: "user@amsbox.local" });
    userUpdate.mockResolvedValue({});
    const result = await resetUserPassword("u1", { password: "super-secret-1" }, actor);
    expect(result.ok).toBe(true);
    expect(hashPassword).toHaveBeenCalled();
    expect(auditRecord).toHaveBeenCalledWith(
      expect.objectContaining({ action: "user.password_reset" }),
    );
  });
});
