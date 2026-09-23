import Link from "next/link";

import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { requireSessionUser } from "@/lib/rbac/session";
import { listNotifications } from "@/lib/notifications/service";
import { NOTIFICATION_TYPE_LABELS } from "@/lib/notifications/constants";
import { NotificationsClient } from "@/components/notifications/notifications-client";

export const dynamic = "force-dynamic";

export default async function NotificationsPage({
  searchParams,
}: {
  searchParams: Promise<{ filter?: string; page?: string }>;
}) {
  const user = await requireSessionUser();
  const params = await searchParams;
  const filter = params.filter === "unread" ? "unread" : "all";
  const page = Math.max(1, Number.parseInt(params.page ?? "1", 10) || 1);

  const result = await listNotifications(user.id, { filter, page });

  const totalPages = Math.max(1, Math.ceil(result.total / result.pageSize));

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold text-zinc-900 dark:text-zinc-100">Notifications</h2>
          <p className="text-sm text-zinc-500 dark:text-zinc-400 dark:text-zinc-400">
            {result.unreadCount} unread · {result.total} total
          </p>
        </div>
        <NotificationsClient unreadCount={result.unreadCount} />
      </div>

      <div className="flex gap-2">
        <Link
          href="/notifications"
          className={`rounded-md px-3 py-1.5 text-sm ${filter === "all" ? "bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900" : "border border-zinc-200 bg-white text-zinc-700 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300"}`}
        >
          All
        </Link>
        <Link
          href="/notifications?filter=unread"
          className={`rounded-md px-3 py-1.5 text-sm ${filter === "unread" ? "bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900" : "border border-zinc-200 bg-white text-zinc-700 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300"}`}
        >
          Unread
        </Link>
      </div>

      {result.items.length === 0 ? (
        <Card>
          <CardContent className="py-10 text-center text-sm text-zinc-500 dark:text-zinc-400">
            {filter === "unread" ? "No unread notifications." : "No notifications yet."}
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-2">
          {result.items.map((n) => (
            <Link key={n.id} href={n.link ?? "#"}>
              <Card className={n.readAt ? "opacity-70" : ""}>
                <CardContent className="flex items-start justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      {!n.readAt ? (
                        <span className="inline-block h-2 w-2 shrink-0 rounded-full bg-blue-600" aria-label="Unread" />
                      ) : null}
                      <p className="truncate text-sm font-medium text-zinc-900 dark:text-zinc-100">{n.title}</p>
                    </div>
                    {n.body ? (
                      <p className="mt-0.5 line-clamp-2 text-sm text-zinc-500 dark:text-zinc-400 dark:text-zinc-400">{n.body}</p>
                    ) : null}
                    <p className="mt-1 text-xs text-zinc-400 dark:text-zinc-500 dark:text-zinc-400">
                      {new Date(n.createdAt).toLocaleString()}
                    </p>
                  </div>
                  <Badge variant="secondary" className="shrink-0">
                    {NOTIFICATION_TYPE_LABELS[n.type as keyof typeof NOTIFICATION_TYPE_LABELS] ?? n.type}
                  </Badge>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      )}

      {totalPages > 1 ? (
        <div className="flex items-center justify-between text-sm">
          <span className="text-zinc-500 dark:text-zinc-400 dark:text-zinc-400">
            Page {result.page} of {totalPages}
          </span>
          <div className="flex gap-2">
            {result.page > 1 ? (
              <Link
                className="rounded-md border border-zinc-200 px-3 py-1.5 dark:border-zinc-700 dark:text-zinc-300"
                href={`/notifications?filter=${filter}&page=${result.page - 1}`}
              >
                Previous
              </Link>
            ) : null}
            {result.page < totalPages ? (
              <Link
                className="rounded-md border border-zinc-200 px-3 py-1.5 dark:border-zinc-700 dark:text-zinc-300"
                href={`/notifications?filter=${filter}&page=${result.page + 1}`}
              >
                Next
              </Link>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}
