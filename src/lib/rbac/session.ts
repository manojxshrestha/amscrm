import "server-only";
import type { NextRequest } from "next/server";
import { auth } from "@/auth";
import { hasPermission, type Principal } from "@/lib/rbac/check";
import type { PermissionCode } from "@/lib/rbac/permissions";
import { ForbiddenError, UnauthorizedError } from "@/lib/errors";

export type SessionUser = {
  id: string;
  email: string;
  name: string | null;
  permissions: string[];
  roles: string[];
  isActive: boolean;
};

export async function getSessionUser(): Promise<SessionUser | null> {
  const session = await auth();
  if (!session?.user) {
    return null;
  }
  const user = session.user as Partial<SessionUser>;
  if (!user.id || !user.email || user.isActive === false) {
    return null;
  }
  return {
    id: user.id,
    email: user.email,
    name: user.name ?? null,
    permissions: user.permissions ?? [],
    roles: user.roles ?? [],
    isActive: user.isActive ?? true,
  };
}

export async function requireSessionUser(): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) {
    throw new UnauthorizedError();
  }
  return user;
}

export function toPrincipal(user: SessionUser): Principal {
  return { permissions: user.permissions, isActive: user.isActive };
}

export async function requirePermission(permission: PermissionCode): Promise<SessionUser> {
  const user = await requireSessionUser();
  if (!hasPermission(toPrincipal(user), permission)) {
    throw new ForbiddenError(`Missing permission: ${permission}`);
  }
  return user;
}

export function hasUserPermission(user: SessionUser, permission: PermissionCode): boolean {
  return hasPermission(toPrincipal(user), permission);
}

/** Lightweight check for middleware using only request context (no DB). */
export function middlewareHasPermission(
  permissions: string[],
  permission: string,
  isActive: boolean,
): boolean {
  return hasPermission({ permissions, isActive }, permission);
}

export type { NextRequest };
