export type PermissionLike = string | { code: string };

export type Principal = {
  permissions: PermissionLike[];
  isActive?: boolean;
};

function toCode(permission: PermissionLike): string {
  return typeof permission === "string" ? permission : permission.code;
}

export function normalizePermissions(permissions: PermissionLike[]): string[] {
  return [...new Set(permissions.map(toCode))];
}

export function hasPermission(principal: Principal, permission: PermissionCodeLike): boolean {
  if (principal.isActive === false) {
    return false;
  }
  const wanted = toCode(permission);
  return principal.permissions.some((p) => toCode(p) === wanted);
}

export function hasAnyPermission(
  principal: Principal,
  permissions: PermissionCodeLike[],
): boolean {
  return permissions.some((p) => hasPermission(principal, p));
}

export function hasAllPermissions(
  principal: Principal,
  permissions: PermissionCodeLike[],
): boolean {
  return permissions.every((p) => hasPermission(principal, p));
}

type PermissionCodeLike = PermissionLike;

export function getPermissionCodes(principal: Principal): string[] {
  return normalizePermissions(principal.permissions);
}
