import "server-only";
import { Prisma } from "@prisma/client";

import { prisma } from "@/lib/prisma";
import type { AuditAction } from "@/lib/audit/constants";
import { AUDIT_PAGE_SIZE } from "@/lib/audit/constants";

export type AuditActor = {
  userId?: string | null;
  email?: string | null;
  ip?: string | null;
  requestId?: string | null;
  context?: string | null;
};

export type RecordAuditInput = AuditActor & {
  action: AuditAction | string;
  entityType?: string;
  entityId?: string;
  before?: unknown;
  after?: unknown;
};

/**
 * Append an immutable audit row. Best-effort: failures are logged, never
 * break the business operation being audited.
 * There is intentionally no updateAudit / deleteAudit in this module.
 */
export async function recordAudit(input: RecordAuditInput): Promise<void> {
  try {
    await prisma.auditLog.create({
      data: {
        userId: input.userId ?? null,
        email: input.email ?? null,
        action: input.action,
        entityType: input.entityType ?? null,
        entityId: input.entityId ?? null,
        before: toJsonInput(input.before),
        after: toJsonInput(input.after),
        ip: input.ip ?? null,
        requestId: input.requestId ?? null,
        context: input.context ?? null,
      },
    });
  } catch (error) {
    console.error("audit_record_failed", error);
  }
}

function toJsonInput(value: unknown): Prisma.InputJsonValue | typeof Prisma.JsonNull | undefined {
  if (value === undefined) return undefined;
  if (value === null) return Prisma.JsonNull;
  if (typeof value === "object") return value as Prisma.InputJsonValue;
  return { value } as Prisma.InputJsonValue;
}

export type AuditListItem = {
  id: string;
  userId: string | null;
  email: string | null;
  action: string;
  entityType: string | null;
  entityId: string | null;
  before: unknown;
  after: unknown;
  ip: string | null;
  requestId: string | null;
  context: string | null;
  createdAt: Date;
  user: { id: string; name: string | null; email: string } | null;
};

export type ListAuditResult = {
  items: AuditListItem[];
  total: number;
  page: number;
  pageSize: number;
};

export type ListAuditQuery = {
  page?: number;
  pageSize?: number;
  action?: string;
  entityType?: string;
  entityId?: string;
  userId?: string;
  q?: string;
};

export async function listAudit(query: ListAuditQuery = {}): Promise<ListAuditResult> {
  const page = Math.max(1, query.page ?? 1);
  const pageSize = Math.min(100, Math.max(1, query.pageSize ?? AUDIT_PAGE_SIZE));

  const where = {
    ...(query.action ? { action: query.action } : {}),
    ...(query.entityType ? { entityType: query.entityType } : {}),
    ...(query.entityId ? { entityId: query.entityId } : {}),
    ...(query.userId ? { userId: query.userId } : {}),
    ...(query.q
      ? {
          OR: [
            { action: { contains: query.q, mode: "insensitive" as const } },
            { email: { contains: query.q, mode: "insensitive" as const } },
            { entityId: { contains: query.q } },
          ],
        }
      : {}),
  };

  const [total, rows] = await Promise.all([
    prisma.auditLog.count({ where }),
    prisma.auditLog.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
      select: {
        id: true,
        userId: true,
        email: true,
        action: true,
        entityType: true,
        entityId: true,
        before: true,
        after: true,
        ip: true,
        requestId: true,
        context: true,
        createdAt: true,
        user: { select: { id: true, name: true, email: true } },
      },
    }),
  ]);

  return { items: rows, total, page, pageSize };
}

export async function countAudit(): Promise<number> {
  return prisma.auditLog.count();
}
