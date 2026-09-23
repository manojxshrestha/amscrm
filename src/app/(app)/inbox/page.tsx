import Link from "next/link";
import { Suspense } from "react";

import { requirePermission } from "@/lib/rbac/session";
import { listConversations } from "@/lib/messages/service";
import { listConversationsQuery } from "@/lib/messages/schemas";
import {
  CHANNEL_LABELS,
  CONVERSATION_STATUSES,
  MESSAGE_CHANNELS,
} from "@/lib/messages/constants";
import { formatDate } from "@/components/work/badges";
import { WorkEmptyState } from "@/components/work/empty";
import { WorkTableSkeleton } from "@/components/work/skeleton";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

type Search = { [key: string]: string | string[] | undefined };

function first(v: string | string[] | undefined): string | undefined {
  return Array.isArray(v) ? v[0] : v;
}

const channelBadge: Record<string, string> = {
  facebook: "bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300",
  whatsapp: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300",
  instagram: "bg-pink-100 text-pink-800 dark:bg-pink-950 dark:text-pink-300",
};

async function ConversationList({ searchParams }: { searchParams: Search }) {
  const parsed = listConversationsQuery.safeParse({
    page: first(searchParams.page) ?? "1",
    pageSize: first(searchParams.pageSize) ?? "20",
    q: first(searchParams.q) ?? undefined,
    channel: first(searchParams.channel) ?? undefined,
    status: first(searchParams.status) ?? undefined,
    sort: first(searchParams.sort) ?? "lastMessageAt",
    dir: first(searchParams.dir) ?? "desc",
  });

  const query = parsed.success ? parsed.data : listConversationsQuery.parse({});
  const result = await listConversations(query);
  const hasQuery = Boolean(query.q || query.channel || query.status);

  if (result.items.length === 0 && !hasQuery) {
    return (
      <WorkEmptyState
        title="No conversations yet"
        description="Messages from Facebook, WhatsApp, and Instagram will appear here once the Meta webhook is connected."
      />
    );
  }
  if (result.items.length === 0) {
    return <WorkEmptyState hasQuery title="" description="" />;
  }

  const buildQuery = (patch: Record<string, string>) => {
    const params = new URLSearchParams();
    params.set("page", String(patch.page ?? query.page));
    if (query.q) params.set("q", query.q);
    if (query.channel) params.set("channel", query.channel);
    if (query.status) params.set("status", query.status);
    if (patch.q) params.set("q", patch.q);
    if (patch.channel) params.set("channel", patch.channel);
    if (patch.status) params.set("status", patch.status);
    return `?${params.toString()}`;
  };

  return (
    <div className="space-y-4">
      <form method="get" className="flex flex-wrap gap-2">
        <input
          name="q"
          defaultValue={query.q ?? ""}
          placeholder="Search conversations…"
          className="h-9 w-56 rounded-md border border-zinc-200 bg-white px-3 text-sm focus:border-zinc-400 focus:outline-none dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
        />
        <select
          name="channel"
          defaultValue={query.channel ?? ""}
          className="h-9 rounded-md border border-zinc-200 bg-white px-2 text-sm dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
        >
          <option value="">All channels</option>
          {MESSAGE_CHANNELS.map((c) => (
            <option key={c} value={c}>
              {CHANNEL_LABELS[c]}
            </option>
          ))}
        </select>
        <select
          name="status"
          defaultValue={query.status ?? ""}
          className="h-9 rounded-md border border-zinc-200 bg-white px-2 text-sm dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
        >
          <option value="">All statuses</option>
          {CONVERSATION_STATUSES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
        <button
          type="submit"
          className="h-9 rounded-md bg-zinc-900 px-3 text-sm font-medium text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200"
        >
          Filter
        </button>
      </form>

      <div className="overflow-x-auto rounded-lg border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-zinc-200 bg-zinc-50 text-xs uppercase tracking-wide text-zinc-500 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-400">
            <tr>
              <th className="px-4 py-3 font-medium">Channel</th>
              <th className="px-4 py-3 font-medium">Contact</th>
              <th className="px-4 py-3 font-medium">Last message</th>
              <th className="px-4 py-3 font-medium">Linked</th>
              <th className="px-4 py-3 font-medium">Status</th>
              <th className="px-4 py-3 font-medium">Unread</th>
              <th className="px-4 py-3 font-medium">Updated</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
            {result.items.map((c) => (
              <tr key={c.id} className="hover:bg-zinc-50 dark:hover:bg-zinc-800/60">
                <td className="px-4 py-3">
                  <span
                    className={cn(
                      "inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium",
                      channelBadge[c.channel] ?? "bg-zinc-100 text-zinc-700",
                    )}
                  >
                    {CHANNEL_LABELS[c.channel as keyof typeof CHANNEL_LABELS] ?? c.channel}
                  </span>
                </td>
                <td className="px-4 py-3">
                  <Link
                    href={`/inbox/${c.id}`}
                    className="font-medium text-zinc-900 hover:underline dark:text-zinc-100"
                  >
                    {c.contactName || c.contactIdentifier || c.channelThreadId}
                  </Link>
                  {c.contactIdentifier && c.contactName ? (
                    <div className="text-xs text-zinc-500 dark:text-zinc-400">
                      {c.contactIdentifier}
                    </div>
                  ) : null}
                </td>
                <td className="max-w-xs truncate px-4 py-3 text-zinc-600 dark:text-zinc-300">
                  {c.lastMessagePreview || "—"}
                </td>
                <td className="px-4 py-3 text-zinc-600 dark:text-zinc-300">
                  {c.lead ? (
                    <Link href={`/leads/${c.lead.id}`} className="hover:underline">
                      {c.lead.title}
                    </Link>
                  ) : c.customer ? (
                    <Link href={`/customers/${c.customer.id}`} className="hover:underline">
                      {c.customer.name}
                    </Link>
                  ) : (
                    "—"
                  )}
                </td>
                <td className="px-4 py-3 text-zinc-600 dark:text-zinc-300">{c.status}</td>
                <td className="px-4 py-3">
                  {c.unreadCount > 0 ? (
                    <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-zinc-900 px-1.5 text-xs font-semibold text-white dark:bg-zinc-100 dark:text-zinc-900">
                      {c.unreadCount}
                    </span>
                  ) : (
                    <span className="text-zinc-400">0</span>
                  )}
                </td>
                <td className="px-4 py-3 text-zinc-500 dark:text-zinc-400">
                  {formatDate(c.lastMessageAt ?? c.updatedAt)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="flex items-center justify-between text-sm text-zinc-500 dark:text-zinc-400">
        <span>
          {result.total} conversation{result.total === 1 ? "" : "s"} · page {result.page} of{" "}
          {result.pageCount}
        </span>
        <div className="flex gap-2">
          {query.page > 1 ? (
            <Link
              className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
              href={buildQuery({ page: String(query.page - 1) })}
            >
              Previous
            </Link>
          ) : null}
          {query.page < result.pageCount ? (
            <Link
              className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
              href={buildQuery({ page: String(query.page + 1) })}
            >
              Next
            </Link>
          ) : null}
        </div>
      </div>
    </div>
  );
}

export default async function InboxPage({ searchParams }: { searchParams: Promise<Search> }) {
  await requirePermission("messages.view");
  const sp = await searchParams;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold tracking-tight">Inbox</h2>
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            Facebook, WhatsApp, and Instagram messages
          </p>
        </div>
      </div>

      <Suspense fallback={<WorkTableSkeleton />}>
        <ConversationList searchParams={sp} />
      </Suspense>
    </div>
  );
}
