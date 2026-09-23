import type { Prisma } from "@prisma/client";
import { hasPermission } from "@/lib/rbac/check";

export type ScopeDomain =
  | "leads"
  | "customers"
  | "quotations"
  | "orders"
  | "tasks"
  | "tickets";

export type ScopeActor = {
  id: string;
  permissions?: string[];
  isActive?: boolean;
};

const VIEW_ALL_CODE: Record<ScopeDomain, string> = {
  leads: "leads.view.all",
  customers: "customers.view.all",
  quotations: "quotations.view.all",
  orders: "orders.view.all",
  tasks: "tasks.view.all",
  tickets: "tickets.view.all",
};

const OWNERSHIP_FIELDS: Record<ScopeDomain, readonly string[]> = {
  leads: ["assignedToId", "ownerId", "createdById"],
  customers: ["assignedToId", "createdById"],
  quotations: ["assignedToId", "createdById"],
  orders: ["assignedToId", "createdById"],
  tasks: ["assignedToId", "createdById"],
  tickets: ["assignedToId", "createdById"],
};

export function canViewAll(
  actor: ScopeActor | null | undefined,
  domain: ScopeDomain,
): boolean {
  if (!actor || actor.isActive === false) return false;
  if (!actor.permissions) return false;
  return hasPermission({ permissions: actor.permissions, isActive: actor.isActive }, VIEW_ALL_CODE[domain]);
}

export function ownershipScopeClause(
  actorId: string,
  domain: ScopeDomain,
): Prisma.LeadWhereInput | Prisma.CustomerWhereInput | object {
  const or = OWNERSHIP_FIELDS[domain].map((field) => ({ [field]: actorId }));
  return { OR: or };
}

/**
 * Restrict a Prisma `where` to records the actor may see.
 * Holders of `{domain}.view.all` (or no actor → unrestricted for trusted internal calls)
 * keep the original filter. Otherwise only assigned / owned / created records match.
 */
export function applyScope<T extends object>(
  where: T,
  actor: ScopeActor | null | undefined,
  domain: ScopeDomain,
): T {
  if (!actor) return where;
  if (canViewAll(actor, domain)) return where;
  return { AND: [where, ownershipScopeClause(actor.id, domain)] } as T;
}

export function toScope(actor: { id: string; permissions?: string[]; isActive?: boolean }): ScopeActor {
  return {
    id: actor.id,
    permissions: actor.permissions ?? [],
    isActive: actor.isActive,
  };
}
