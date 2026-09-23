import "server-only";
import { Prisma } from "@prisma/client";

import { prisma } from "@/lib/prisma";
import { ConflictError, NotFoundError, ValidationError } from "@/lib/errors";
import { hashPassword } from "@/lib/password";
import { recordAudit, type AuditActor } from "@/lib/audit/service";
import type {
  CreateUserInput,
  ListUsersQuery,
  ResetPasswordInput,
  UpdateUserInput,
} from "@/lib/users/schemas";

export type UserActor = AuditActor & { id: string };

const roleSummary = {
  select: { id: true, name: true, description: true, isSystem: true },
} as const;

const userListSelect = {
  id: true,
  email: true,
  name: true,
  isActive: true,
  createdAt: true,
  updatedAt: true,
  roles: { select: { role: roleSummary } },
  staffProfile: { select: { id: true, firstName: true, lastName: true } },
} as const;

export type UserListItem = Prisma.UserGetPayload<{ select: typeof userListSelect }>;

export type PagedUsers = {
  items: UserPublic[];
  total: number;
  page: number;
  limit: number;
  pageCount: number;
};

export type UserPublic = Omit<UserListItem, "roles"> & {
  roles: { id: string; name: string; description: string | null; isSystem: boolean }[];
  roleNames: string[];
};

export function rolesOf(user: { roles: { role: { name: string } }[] }): string[] {
  return user.roles.map((r) => r.role.name);
}

function publicUser(user: UserListItem): UserPublic {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    isActive: user.isActive,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
    staffProfile: user.staffProfile,
    roles: user.roles.map((r) => r.role),
    roleNames: rolesOf(user),
  };
}

export async function listUsers(query: ListUsersQuery): Promise<PagedUsers> {
  const where: Prisma.UserWhereInput = {
    ...(query.search
      ? {
          OR: [
            { email: { contains: query.search, mode: "insensitive" } },
            { name: { contains: query.search, mode: "insensitive" } },
          ],
        }
      : {}),
    ...(query.roleId ? { roles: { some: { roleId: query.roleId } } } : {}),
    ...(query.status === "active" ? { isActive: true } : {}),
    ...(query.status === "inactive" ? { isActive: false } : {}),
  };

  const orderBy: Prisma.UserOrderByWithRelationInput =
    query.sort === "email"
      ? { email: query.dir }
      : query.sort === "name"
        ? { name: query.dir }
        : { createdAt: query.dir };

  const [total, rows] = await Promise.all([
    prisma.user.count({ where }),
    prisma.user.findMany({
      where,
      orderBy,
      skip: (query.page - 1) * query.limit,
      take: query.limit,
      select: userListSelect,
    }),
  ]);

  return {
    items: rows.map(publicUser),
    total,
    page: query.page,
    limit: query.limit,
    pageCount: Math.max(1, Math.ceil(total / query.limit)),
  };
}

export async function getUser(id: string): Promise<UserPublic> {
  const user = await prisma.user.findUnique({ where: { id }, select: userListSelect });
  if (!user) throw new NotFoundError("User not found");
  return publicUser(user);
}

async function resolveRoleIds(roleIds: string[] | undefined): Promise<string[]> {
  if (!roleIds) return [];
  const unique = [...new Set(roleIds)];
  if (unique.length === 0) return [];
  const found = await prisma.role.findMany({
    where: { id: { in: unique } },
    select: { id: true },
  });
  if (found.length !== unique.length) {
    throw new ValidationError("One or more roles do not exist");
  }
  return found.map((r) => r.id);
}

async function hasUsersManage(roleIds: string[]): Promise<boolean> {
  if (roleIds.length === 0) return false;
  const count = await prisma.role.count({
    where: {
      id: { in: roleIds },
      permissions: { some: { permission: { code: "users.manage" } } },
    },
  });
  return count > 0;
}

async function assertNotLastActiveManager(targetUserId: string): Promise<void> {
  const target = await prisma.user.findUnique({
    where: { id: targetUserId },
    include: {
      roles: {
        include: {
          role: {
            include: { permissions: { include: { permission: true } } },
          },
        },
      },
    },
  });
  if (!target) throw new NotFoundError("User not found");

  const targetManages = target.roles.some((ur) =>
    ur.role.permissions.some((p) => p.permission.code === "users.manage"),
  );
  if (!targetManages) return;

  const others = await prisma.user.count({
    where: {
      id: { not: targetUserId },
      isActive: true,
      roles: { some: { role: { permissions: { some: { permission: { code: "users.manage" } } } } } },
    },
  });
  if (others === 0) {
    throw new ValidationError("Cannot remove the last active user with users.manage");
  }
}

export async function createUser(input: CreateUserInput, actor: UserActor): Promise<UserPublic> {
  const email = input.email.trim().toLowerCase();
  const existing = await prisma.user.findUnique({ where: { email }, select: { id: true } });
  if (existing) throw new ConflictError("A user with this email already exists");

  const roleIds = await resolveRoleIds(input.roleIds);
  const passwordHash = await hashPassword(input.password);

  const user = await prisma.user.create({
    data: {
      email,
      name: input.name ?? null,
      passwordHash,
      isActive: input.isActive ?? true,
      ...(roleIds.length > 0
        ? { roles: { create: roleIds.map((roleId) => ({ roleId })) } }
        : {}),
    },
    select: userListSelect,
  });

  await recordAudit({
    userId: actor.id,
    email: actor.email ?? null,
    action: "user.created",
    entityType: "User",
    entityId: user.id,
    after: { email: user.email, name: user.name, isActive: user.isActive, roleIds },
  });

  return publicUser(user);
}

export async function updateUser(
  id: string,
  input: UpdateUserInput,
  actor: UserActor,
): Promise<UserPublic> {
  const existing = await prisma.user.findUnique({ where: { id }, select: userListSelect });
  if (!existing) throw new NotFoundError("User not found");

  let email: string | undefined;
  if (input.email !== undefined) {
    email = input.email.trim().toLowerCase();
    if (email !== existing.email) {
      const clash = await prisma.user.findUnique({ where: { email }, select: { id: true } });
      if (clash && clash.id !== id) {
        throw new ConflictError("A user with this email already exists");
      }
    }
  }

  const nextIsActive = input.isActive ?? existing.isActive;
  const deactivating = existing.isActive && nextIsActive === false;

  if (deactivating && id === actor.id) {
    throw new ValidationError("You cannot deactivate your own account");
  }

  let roleIds: string[] | null = null;
  let beforeRoleIds: string[] | null = null;

  if (input.roleIds !== undefined) {
    roleIds = await resolveRoleIds(input.roleIds);
    beforeRoleIds = (
      await prisma.userRole.findMany({ where: { userId: id }, select: { roleId: true } })
    ).map((r) => r.roleId);

    if (id === actor.id) {
      if (roleIds.length === 0) {
        throw new ValidationError("You cannot remove all roles from your own account");
      }
      if (!(await hasUsersManage(roleIds))) {
        throw new ValidationError("You cannot remove users.manage from your own account");
      }
    }

    if (!(await hasUsersManage(roleIds))) {
      await assertNotLastActiveManager(id);
    }
  } else if (deactivating) {
    const currentRoleIds = (
      await prisma.userRole.findMany({ where: { userId: id }, select: { roleId: true } })
    ).map((r) => r.roleId);
    if (await hasUsersManage(currentRoleIds)) {
      await assertNotLastActiveManager(id);
    }
  }

  const user = await prisma.$transaction(async (tx) => {
    if (roleIds !== null) {
      await tx.userRole.deleteMany({ where: { userId: id } });
      if (roleIds.length > 0) {
        await tx.userRole.createMany({
          data: roleIds.map((roleId) => ({ userId: id, roleId })),
        });
      }
    }

    return tx.user.update({
      where: { id },
      data: {
        ...(email !== undefined ? { email } : {}),
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
      },
      select: userListSelect,
    });
  });

  if (email !== undefined || input.name !== undefined || input.isActive !== undefined) {
    await recordAudit({
      userId: actor.id,
      email: actor.email ?? null,
      action: deactivating ? "user.deactivated" : "user.updated",
      entityType: "User",
      entityId: id,
      before: { email: existing.email, name: existing.name, isActive: existing.isActive },
      after: { email: user.email, name: user.name, isActive: user.isActive },
    });
  }

  if (roleIds !== null && beforeRoleIds) {
    const beforeSet = new Set(beforeRoleIds);
    const afterSet = new Set(roleIds);
    const changed =
      beforeSet.size !== afterSet.size || [...afterSet].some((rid) => !beforeSet.has(rid));
    if (changed) {
      await recordAudit({
        userId: actor.id,
        email: actor.email ?? null,
        action: "user.roles_changed",
        entityType: "User",
        entityId: id,
        before: { roleIds: beforeRoleIds },
        after: { roleIds },
      });
    }
  }

  return publicUser(user);
}

export async function resetUserPassword(
  id: string,
  input: ResetPasswordInput,
  actor: UserActor,
): Promise<{ ok: true }> {
  const existing = await prisma.user.findUnique({
    where: { id },
    select: { id: true, email: true },
  });
  if (!existing) throw new NotFoundError("User not found");

  const passwordHash = await hashPassword(input.password);
  await prisma.user.update({ where: { id }, data: { passwordHash } });

  await recordAudit({
    userId: actor.id,
    email: actor.email ?? null,
    action: "user.password_reset",
    entityType: "User",
    entityId: id,
    after: { email: existing.email },
  });

  return { ok: true };
}
