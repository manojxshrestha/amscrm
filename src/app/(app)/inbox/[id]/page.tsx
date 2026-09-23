import Link from "next/link";
import { notFound } from "next/navigation";

import { requirePermission } from "@/lib/rbac/session";
import { getConversation, updateConversation } from "@/lib/messages/service";
import { CHANNEL_LABELS } from "@/lib/messages/constants";
import { ConversationActions } from "@/components/messages/conversation-actions";
import { formatDate } from "@/components/work/badges";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

function formatTime(value: Date | string | null | undefined): string {
  if (!value) return "";
  const d = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleString("en-GB", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default async function ConversationDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requirePermission("messages.view");
  const { id } = await params;

  let conversation;
  try {
    conversation = await getConversation(id);
  } catch {
    notFound();
  }
  if (!conversation) notFound();

  // Mark read on open
  if (conversation.unreadCount > 0) {
    await updateConversation(id, { markRead: true }, { id: user.id });
    conversation = { ...conversation, unreadCount: 0 };
  }

  const canManage = user.permissions.includes("messages.manage");
  const title =
    conversation.contactName ||
    conversation.contactIdentifier ||
    conversation.channelThreadId;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm text-zinc-500 dark:text-zinc-400">
              {CHANNEL_LABELS[conversation.channel as keyof typeof CHANNEL_LABELS] ??
                conversation.channel}
            </span>
            <h2 className="text-lg font-semibold tracking-tight">{title}</h2>
            <span className="rounded-full bg-zinc-100 px-2 py-0.5 text-xs font-medium text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
              {conversation.status}
            </span>
          </div>
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            {conversation.contactIdentifier ?? conversation.channelThreadId}
            {conversation.lastMessageAt
              ? ` · Last message ${formatDate(conversation.lastMessageAt)}`
              : ""}
          </p>
        </div>
        <div className="flex gap-2">
          <Link
            href="/inbox"
            className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
          >
            Back to inbox
          </Link>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <section className="rounded-lg border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
            <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">Messages</h3>
            {conversation.messages.length === 0 ? (
              <p className="mt-3 text-sm text-zinc-500 dark:text-zinc-400">No messages yet.</p>
            ) : (
              <ul className="mt-4 space-y-3">
                {conversation.messages.map((m) => (
                  <li
                    key={m.id}
                    className={
                      m.direction === "outbound"
                        ? "ml-8 rounded-lg rounded-br-sm bg-zinc-900 px-3 py-2 text-sm text-zinc-50 dark:bg-zinc-100 dark:text-zinc-900"
                        : "mr-8 rounded-lg rounded-bl-sm bg-zinc-100 px-3 py-2 text-sm text-zinc-900 dark:bg-zinc-800 dark:text-zinc-100"
                    }
                  >
                    <div className="whitespace-pre-wrap break-words">{m.body}</div>
                    <div
                      className={
                        m.direction === "outbound"
                          ? "mt-1 text-right text-xs opacity-60"
                          : "mt-1 text-xs text-zinc-500 dark:text-zinc-400"
                      }
                    >
                      {m.senderName ? `${m.senderName} · ` : ""}
                      {formatTime(m.sentAt ?? m.createdAt)}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        <div className="space-y-4">
          <section className="rounded-lg border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
            <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">Linked records</h3>
            <div className="mt-3 space-y-2 text-sm">
              {conversation.lead ? (
                <div>
                  <span className="text-zinc-500 dark:text-zinc-400">Lead: </span>
                  <Link href={`/leads/${conversation.lead.id}`} className="hover:underline">
                    {conversation.lead.title}
                  </Link>
                </div>
              ) : null}
              {conversation.customer ? (
                <div>
                  <span className="text-zinc-500 dark:text-zinc-400">Customer: </span>
                  <Link href={`/customers/${conversation.customer.id}`} className="hover:underline">
                    {conversation.customer.name}
                  </Link>
                </div>
              ) : null}
              {!conversation.lead && !conversation.customer ? (
                <p className="text-zinc-500 dark:text-zinc-400">Not linked to a lead or customer yet.</p>
              ) : null}
            </div>
          </section>

          <ConversationActions
            conversationId={conversation.id}
            status={conversation.status}
            canManage={canManage}
          />
        </div>
      </div>
    </div>
  );
}
