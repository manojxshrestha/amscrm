import "server-only";
import { Prisma } from "@prisma/client";

import { prisma } from "@/lib/prisma";
import { ConflictError, NotFoundError, ValidationError } from "@/lib/errors";
import { recordAudit, type AuditActor } from "@/lib/audit/service";
import type {
  CreateRoleInput,
  SetRolePermissionsInput,
  UpdateRoleInput,
} from "@/lib/roles/schemas";

export type RoleActor = AuditActor & { id: string };

const roleWithPermissions = {
  include: {
    permissions: { include: { permission: { select: { id: true, code: true, description: true } } } },
    _count: { select: { users: true } },
  },
} as const;

export type RoleDetail = Prisma.RoleGetPayload<{ include: typeof roleWithPermissions.include }>;

export type RoleListItem = {
  id: string;
  name: string;
  description: string | null;
  isSystem: boolean;
  createdAt: Date;
  updatedAt: Date;
  permissionCodes: string[];
  userCount: number;
};

function toListItem(role: RoleDetail): RoleListItem {
  return {
    id: role.id,
    name: role.name,
    description: role.description,
    isSystem: role.isSystem,
    createdAt: role.createdAt,
    updatedAt: role.updatedAt,
    permissionCodes: role.permissions.map((p) => p.permission.code).sort(),
    userCount: role._count.users,
  };
}

export async function listRoles(): Promise<RoleListItem[]> {
  const roles = await prisma.role.findMany({
    orderBy: { name: "asc" },
    include: roleWithPermissions.include,
  });
  return roles.map(toListItem);
}

export async function getRole(id: string): Promise<RoleListItem> {
  const role = await prisma.role.findUnique({ where: { id }, include: roleWithPermissions.include });
  if (!role) throw new NotFoundError("Role not found");
  return toListItem(role);
}

async function resolvePermissionIds(codes: string[]): Promise<string[]> {
  const unique = [...new Set(codes)];
  if (unique.length === 0) return [];
  const found = await prisma.permission.findMany({
    where: { code: { in: unique } },
    select: { id: true },
  });
  if (found.length !== unique.length) {
    throw new ValidationError("One or more permission codes do not exist");
  }
  return found.map((p) => p.id);
}

export async function createRole(input: CreateRoleInput, actor: RoleActor): Promise<RoleListItem> {
  const name = input.name.trim().toLowerCase();
  const existing = await prisma.role.findUnique({ where: { name }, select: { id: true } });
  if (existing) throw new ConflictError("A role with this name already exists");

  const permissionIds = await resolvePermissionIds(input.permissionCodes ?? []);

  const role = await prisma.$transaction(async (tx) => {
    const created = await tx.role.create({
      data: {
        name,
        description: input.description ?? null,
        isSystem: false,
      },
    });
    if (permissionIds.length > 0) {
      await tx.rolePermission.createMany({
        data: permissionIds.map((permissionId) => ({
          roleId: created.id,
          permissionId,
        })),
        skipDuplicates: true,
      });
    }
    return tx.role.findUniqueOrThrow({
      where: { id: created.id },
      include: roleWithPermissions.include,
    });
  });

  await recordAudit({
    userId: actor.id,
    email: actor.email ?? null,
    action: "role.created",
    entityType: "Role",
    entityId: role.id,
    after: { name: role.name, description: role.description, permissionCodes: input.permissionCodes ?? [] },
  });

  return toListItem(role);
}

export async function updateRole(
  id: string,
  input: UpdateRoleInput,
  actor: RoleActor,
): Promise<RoleListItem> {
  const existing = await prisma.role.findUnique({
    where: { id },
    include: roleWithPermissions.include,
  });
  if (!existing) throw new NotFoundError("Role not found");

  if (input.name !== undefined && input.name.trim().toLowerCase() !== existing.name) {
    const name = input.name.trim().toLowerCase();
    const clash = await prisma.role.findUnique({ where: { name }, select: { id: true } });
    if (clash && clash.id !== id) {
      throw new ConflictError("A role with this name already exists");
    }
  }

  const name = input.name !== undefined ? input.name.trim().toLowerCase() : undefined;

  const role = await prisma.role.update({
    where: { id },
    data: {
      ...(name !== undefined ? { name } : {}),
      ...(input.description !== undefined ? { description: input.description } : {}),
    },
    include: roleWithPermissions.include,
  });

  await recordAudit({
    userId: actor.id,
    email: actor.email ?? null,
    action: "role.updated",
    entityType: "Role",
    entityId: id,
    before: { name: existing.name, description: existing.description },
    after: { name: role.name, description: role.description },
  });

  return toListItem(role);
}

export async function setRolePermissions(
  id: string,
  input: SetRolePermissionsInput,
  actor: RoleActor,
): Promise<RoleListItem> {
  const existing = await prisma.role.findUnique({
    where: { id },
    include: roleWithPermissions.include,
  });
  if (!existing) throw new NotFoundError("Role not found");

  const before = existing.permissions.map((p) => p.permission.code).sort();
  const permissionIds = await resolvePermissionIds(input.permissionCodes);
  const after = [...new Set(input.permissionCodes)].sort();

  await prisma.$transaction(async (tx) => {
    await tx.rolePermission.deleteMany({ where: { roleId: id } });
    if (permissionIds.length > 0) {
      await tx.rolePermission.createMany({
        data: permissionIds.map((permissionId) => ({ roleId: id, permissionId })),
        skipDuplicates: true,
      });
    }
  });

  await recordAudit({
    userId: actor.id,
    email: actor.email ?? null,
    action: "permission.changed",
    entityType: "Role",
    entityId: id,
    before: { permissionCodes: before },
    after: { permissionCodes: after, roleName: existing.name },
  });

  await recordAudit({
    userId: actor.id,
    email: actor.email ?? null,
    action: "role.updated",
    entityType: "Role",
    entityId: id,
    before: { permissionCount: before.length },
    after: { permissionCount: after.length },
  });

  return getRole(id);
}

export async function deleteRole(id: string, actor: RoleActor): Promise<{ ok: true }> {
  const existing = await prisma.role.findUnique({
    where: { id },
    include: { _count: { select: { users: true } } },
  });
  if (!existing) throw new NotFoundError("Role not found");
  if (existing.isSystem) {
    throw new ValidationError("System roles cannot be deleted");
  }
  if (existing._count.users > 0) {
    throw new ValidationError("Cannot delete a role that is still assigned to users", {
      userCount: existing._count.users,
    });
  }

  await prisma.role.delete({ where: { id } });

  await recordAudit({
    userId: actor.id,
    email: actor.email ?? null,
    action: "role.deleted",
    entityType: "Role",
    entityId: id,
    before: { name: existing.name, description: existing.description },
  });

  return { ok: true };
}
