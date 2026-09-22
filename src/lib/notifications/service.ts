import "server-only";

import { prisma } from "@/lib/prisma";
import type { NotificationType } from "@/lib/notifications/constants";
import { NOTIFICATION_PAGE_SIZE } from "@/lib/notifications/constants";

export type CreateNotificationInput = {
  userId: string;
  type: NotificationType;
  title: string;
  body?: string;
  link?: string;
  entityType?: string;
  entityId?: string;
};

/**
 * Create an in-app notification. Best-effort: failures are logged, never
 * break the business operation that triggered the event.
 */
export async function notify(input: CreateNotificationInput): Promise<void> {
  try {
    await prisma.notification.create({
      data: {
        userId: input.userId,
        type: input.type,
        title: input.title,
        body: input.body ?? null,
        link: input.link ?? null,
        entityType: input.entityType ?? null,
        entityId: input.entityId ?? null,
      },
    });
  } catch (error) {
    console.error("notification_create_failed", error);
  }
}

/** Notify many users (e.g. managers on leave request) with the same payload. */
export async function notifyMany(
  userIds: string[],
  input: Omit<CreateNotificationInput, "userId">,
): Promise<void> {
  const unique = [...new Set(userIds)].filter(Boolean);
  if (unique.length === 0) return;
  try {
    await prisma.notification.createMany({
      data: unique.map((userId) => ({
        userId,
        type: input.type,
        title: input.title,
        body: input.body ?? null,
        link: input.link ?? null,
        entityType: input.entityType ?? null,
        entityId: input.entityId ?? null,
      })),
    });
  } catch (error) {
    console.error("notification_createMany_failed", error);
  }
}

export type NotificationListItem = {
  id: string;
  type: string;
  title: string;
  body: string | null;
  link: string | null;
  entityType: string | null;
  entityId: string | null;
  readAt: Date | null;
  createdAt: Date;
};

export type ListNotificationsResult = {
  items: NotificationListItem[];
  total: number;
  page: number;
  pageSize: number;
  unreadCount: number;
};

export async function listNotifications(
  userId: string,
  opts: { filter: "all" | "unread"; page: number; pageSize?: number },
): Promise<ListNotificationsResult> {
  const pageSize = opts.pageSize ?? NOTIFICATION_PAGE_SIZE;
  const where = {
    userId,
    ...(opts.filter === "unread" ? { readAt: null } : {}),
  };

  const [total, unreadCount, rows] = await Promise.all([
    prisma.notification.count({ where }),
    prisma.notification.count({ where: { userId, readAt: null } }),
    prisma.notification.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (opts.page - 1) * pageSize,
      take: pageSize,
      select: {
        id: true,
        type: true,
        title: true,
        body: true,
        link: true,
        entityType: true,
        entityId: true,
        readAt: true,
        createdAt: true,
      },
    }),
  ]);

  return { items: rows, total, page: opts.page, pageSize, unreadCount };
}

export async function countUnread(userId: string): Promise<number> {
  return prisma.notification.count({ where: { userId, readAt: null } });
}

/** Mark one notification read. Returns false when not found or owned by another user (no IDOR). */
export async function markRead(userId: string, id: string): Promise<boolean> {
  const existing = await prisma.notification.findFirst({
    where: { id, userId },
    select: { id: true, readAt: true },
  });
  if (!existing) return false;
  if (existing.readAt) return true; // already read — idempotent
  await prisma.notification.update({
    where: { id },
    data: { readAt: new Date() },
  });
  return true;
}

/** Mark all (optionally one type) of the user's notifications read. */
export async function markAllRead(userId: string, type?: string): Promise<number> {
  const result = await prisma.notification.updateMany({
    where: {
      userId,
      readAt: null,
      ...(type ? { type } : {}),
    },
    data: { readAt: new Date() },
  });
  return result.count;
}
