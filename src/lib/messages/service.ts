import "server-only";

import { prisma } from "@/lib/prisma";
import { recordAudit } from "@/lib/audit/service";
import { notifyMany } from "@/lib/notifications/service";
import { logger } from "@/lib/logger";
import {
  CHANNEL_LABELS,
  type ConversationStatus,
  type MessageChannel,
} from "@/lib/messages/constants";
import type { ParsedInboundMessage } from "@/lib/messages/parse";
import { phoneWhereOr } from "@/lib/messages/phone";
import type { ListConversationsQuery, UpdateConversationInput } from "@/lib/messages/schemas";

export type InboxActor = { id: string };

export type ProcessInboundResult = {
  conversationId: string;
  messageId: string | null;
  deduplicated: boolean;
  leadId: string | null;
  customerId: string | null;
  createdLead: boolean;
};

const conversationSelect = {
  id: true,
  channel: true,
  channelThreadId: true,
  contactIdentifier: true,
  contactName: true,
  contactAvatarUrl: true,
  status: true,
  unreadCount: true,
  lastMessageAt: true,
  lastMessagePreview: true,
  leadId: true,
  customerId: true,
  createdAt: true,
  updatedAt: true,
  lead: {
    select: {
      id: true,
      title: true,
      status: true,
      assignedToId: true,
      assignedTo: { select: { id: true, name: true, email: true } },
    },
  },
  customer: {
    select: { id: true, name: true, status: true },
  },
} as const;

const messageSelect = {
  id: true,
  conversationId: true,
  channelMessageId: true,
  direction: true,
  senderType: true,
  senderName: true,
  body: true,
  contentType: true,
  sentAt: true,
  createdAt: true,
} as const;

async function findLeadByPhone(phone: string | null | undefined) {
  const where = phoneWhereOr(phone);
  if (!where) return null;
  return prisma.lead.findFirst({
    where: { deletedAt: null, archivedAt: null, ...where },
    orderBy: { updatedAt: "desc" },
    select: { id: true, customerId: true, assignedToId: true, title: true },
  });
}

async function findCustomerByPhone(phone: string | null | undefined) {
  const where = phoneWhereOr(phone);
  if (!where) return null;

  const customer = await prisma.customer.findFirst({
    where: { deletedAt: null, archivedAt: null, ...where },
    orderBy: { updatedAt: "desc" },
    select: { id: true, name: true },
  });
  if (customer) return customer;

  const contact = await prisma.contact.findFirst({
    where: where,
    orderBy: { id: "asc" },
    select: { customerId: true, customer: { select: { id: true, name: true } } },
  });
  if (contact?.customer) return contact.customer;
  return null;
}

async function notifyInboxUsers(
  conversationId: string,
  channel: MessageChannel,
  preview: string,
) {
  try {
    const users = await prisma.user.findMany({
      where: {
        isActive: true,
        roles: {
          some: {
            role: {
              permissions: {
                some: { permission: { code: "messages.view" } },
              },
            },
          },
        },
      },
      select: { id: true },
      take: 100,
    });
    const userIds = users.map((u) => u.id);
    await notifyMany(userIds, {
      type: "message.received",
      title: `New ${CHANNEL_LABELS[channel]} message`,
      body: preview.slice(0, 160),
      link: `/inbox/${conversationId}`,
      entityType: "conversation",
      entityId: conversationId,
    });
  } catch (error) {
    logger.warn({ err: error }, "inbox_notify_failed");
  }
}

/**
 * Persist one inbound social message:
 * idempotent on (channelMessageId) within channel via conversation+channelMessageId unique,
 * find/create conversation, match lead/customer by phone, create lead when no match.
 */
export async function processInboundMessage(
  input: ParsedInboundMessage,
  meta: { ip?: string; requestId?: string } = {},
): Promise<ProcessInboundResult> {
  // Idempotency: find existing message by platform id on any conversation of this channel.
  if (input.channelMessageId) {
    const existingConv = await prisma.conversation.findUnique({
      where: {
        channel_channelThreadId: {
          channel: input.channel,
          channelThreadId: input.channelThreadId,
        },
      },
      select: { id: true, leadId: true, customerId: true },
    });
    if (existingConv) {
      const existingMsg = await prisma.socialMessage.findFirst({
        where: {
          conversationId: existingConv.id,
          channelMessageId: input.channelMessageId,
        },
        select: { id: true },
      });
      if (existingMsg) {
        return {
          conversationId: existingConv.id,
          messageId: existingMsg.id,
          deduplicated: true,
          leadId: existingConv.leadId,
          customerId: existingConv.customerId,
          createdLead: false,
        };
      }
    }
  }

  let lead: {
    id: string;
    customerId: string | null;
    assignedToId: string | null;
    title?: string;
  } | null = (await findLeadByPhone(input.phone)) ?? null;
  let customer = await findCustomerByPhone(input.phone);
  if (lead && !customer && lead.customerId) {
    customer = await prisma.customer.findUnique({
      where: { id: lead.customerId },
      select: { id: true, name: true },
    });
  }

  let createdLead = false;

  // Find or create conversation
  let conversation = await prisma.conversation.findUnique({
    where: {
      channel_channelThreadId: {
        channel: input.channel,
        channelThreadId: input.channelThreadId,
      },
    },
    select: { id: true, leadId: true, customerId: true, contactName: true },
  });

  if (!conversation) {
    // No phone match → create a lead (source = channel)
    if (!lead && !customer) {
      const titleName = input.contactName || input.phone || input.channelThreadId;
      const leadRow = await prisma.lead.create({
        data: {
          title: `Social enquiry — ${titleName}`,
          status: "new",
          source: input.channel,
          priority: "medium",
          contactName: input.contactName ?? undefined,
          phone: input.phone ?? undefined,
          requirementNotes: `First message via ${CHANNEL_LABELS[input.channel]}:\n${input.body}`,
          activities: {
            create: {
              type: "created",
              title: "Lead created from social message",
              description: `${CHANNEL_LABELS[input.channel]} inbound message accepted`,
            },
          },
        },
        select: { id: true, customerId: true, assignedToId: true, title: true },
      });
      lead = leadRow;
      createdLead = true;
      await recordAudit({
        action: "webhook.social_message",
        entityType: "lead",
        entityId: leadRow.id,
        ip: meta.ip,
        requestId: meta.requestId,
        context: "POST /api/integrations/meta/webhook",
        after: { channel: input.channel, createdLead: true },
      });
    }

    conversation = await prisma.conversation.create({
      data: {
        channel: input.channel,
        channelThreadId: input.channelThreadId,
        contactIdentifier: input.phone ?? input.channelThreadId,
        contactName: input.contactName,
        contactAvatarUrl: input.contactAvatarUrl,
        leadId: lead?.id ?? null,
        customerId: customer?.id ?? lead?.customerId ?? null,
        status: "open",
        unreadCount: 1,
        lastMessageAt: input.sentAtMs ? new Date(input.sentAtMs) : new Date(),
        lastMessagePreview: input.body.slice(0, 200),
      },
      select: { id: true, leadId: true, customerId: true, contactName: true },
    });
  } else {
    // Backfill link if conversation existed without lead/customer
    const needsLink =
      (!conversation.leadId && lead?.id) || (!conversation.customerId && (customer?.id || lead?.customerId));
    if (needsLink) {
      conversation = await prisma.conversation.update({
        where: { id: conversation.id },
        data: {
          leadId: conversation.leadId ?? lead?.id ?? null,
          customerId: conversation.customerId ?? customer?.id ?? lead?.customerId ?? null,
          contactName: conversation.contactName ?? input.contactName,
          contactAvatarUrl: input.contactAvatarUrl ?? undefined,
        },
        select: { id: true, leadId: true, customerId: true, contactName: true },
      });
    }
  }

  // Idempotent create message
  let message: { id: string } | null = null;
  try {
    message = await prisma.socialMessage.create({
      data: {
        conversationId: conversation.id,
        channelMessageId: input.channelMessageId,
        direction: "inbound",
        senderType: "customer",
        senderName: input.contactName,
        body: input.body,
        contentType: input.contentType,
        payload: (input.payload as object | undefined) ?? undefined,
        sentAt: input.sentAtMs ? new Date(input.sentAtMs) : null,
      },
      select: { id: true },
    });
  } catch (error) {
    // Unique (conversationId, channelMessageId) → concurrent replay
    const code = (error as { code?: string } | null)?.code;
    if (code === "P2002" && input.channelMessageId) {
      const existing = await prisma.socialMessage.findFirst({
        where: { conversationId: conversation.id, channelMessageId: input.channelMessageId },
        select: { id: true },
      });
      return {
        conversationId: conversation.id,
        messageId: existing?.id ?? null,
        deduplicated: true,
        leadId: conversation.leadId,
        customerId: conversation.customerId,
        createdLead: false,
      };
    }
    throw error;
  }

  const sentAt = input.sentAtMs ? new Date(input.sentAtMs) : new Date();
  await prisma.conversation.update({
    where: { id: conversation.id },
    data: {
      unreadCount: { increment: 1 },
      lastMessageAt: sentAt,
      lastMessagePreview: input.body.slice(0, 200),
      contactName: input.contactName ?? undefined,
      contactAvatarUrl: input.contactAvatarUrl ?? undefined,
      contactIdentifier: input.phone ?? undefined,
    },
  });

  // Lead activity for timeline
  if (conversation.leadId || lead?.id) {
    const leadId = conversation.leadId ?? lead?.id;
    if (leadId) {
      try {
        await prisma.leadActivity.create({
          data: {
            leadId,
            type: "email",
            title: `Message received (${CHANNEL_LABELS[input.channel]})`,
            description: input.body.slice(0, 500),
            metadata: { channel: input.channel, conversationId: conversation.id },
          },
        });
      } catch (error) {
        logger.warn({ err: error }, "lead_activity_social_failed");
      }
    }
  }

  if (!createdLead) {
    await recordAudit({
      action: "webhook.social_message",
      entityType: "conversation",
      entityId: conversation.id,
      ip: meta.ip,
      requestId: meta.requestId,
      context: "POST /api/integrations/meta/webhook",
      after: { channel: input.channel, leadId: conversation.leadId },
    });
  }

  await notifyInboxUsers(
    conversation.id,
    input.channel,
    input.body,
  );

  return {
    conversationId: conversation.id,
    messageId: message?.id ?? null,
    deduplicated: false,
    leadId: conversation.leadId ?? lead?.id ?? null,
    customerId: conversation.customerId ?? customer?.id ?? null,
    createdLead,
  };
}

/** Process a full webhook batch; returns per-message results (skips empties). */
export async function processInboundBatch(
  messages: ParsedInboundMessage[],
  meta: { ip?: string; requestId?: string } = {},
): Promise<ProcessInboundResult[]> {
  const results: ProcessInboundResult[] = [];
  for (const m of messages) {
    results.push(await processInboundMessage(m, meta));
  }
  return results;
}

export type ListConversationsResult = {
  items: Array<{
    id: string;
    channel: string;
    channelThreadId: string;
    contactIdentifier: string | null;
    contactName: string | null;
    contactAvatarUrl: string | null;
    status: string;
    unreadCount: number;
    lastMessageAt: Date | null;
    lastMessagePreview: string | null;
    leadId: string | null;
    customerId: string | null;
    createdAt: Date;
    updatedAt: Date;
    lead: { id: string; title: string; status: string; assignedToId: string | null; assignedTo: { id: string; name: string | null; email: string } | null } | null;
    customer: { id: string; name: string; status: string } | null;
  }>;
  total: number;
  page: number;
  pageCount: number;
};

export async function listConversations(
  query: ListConversationsQuery,
): Promise<ListConversationsResult> {
  const where: Record<string, unknown> = {};
  if (query.channel) where.channel = query.channel;
  if (query.status) where.status = query.status;
  if (query.leadId) where.leadId = query.leadId;
  if (query.customerId) where.customerId = query.customerId;
  if (query.q) {
    const q = query.q;
    where.OR = [
      { contactName: { contains: q, mode: "insensitive" } },
      { contactIdentifier: { contains: q } },
      { lastMessagePreview: { contains: q, mode: "insensitive" } },
      { channelThreadId: { contains: q } },
    ];
  }

  const total = await prisma.conversation.count({ where });
  const pageCount = Math.max(1, Math.ceil(total / query.pageSize));
  const page = Math.min(query.page, pageCount);
  const orderBy =
    query.sort === "lastMessageAt"
      ? { lastMessageAt: query.dir }
      : query.sort === "unreadCount"
        ? { unreadCount: query.dir }
        : { createdAt: query.dir };

  const rows = await prisma.conversation.findMany({
    where,
    orderBy: [orderBy, { id: "desc" }],
    skip: (page - 1) * query.pageSize,
    take: query.pageSize,
    select: conversationSelect,
  });

  return { items: rows, total, page, pageCount };
}

export async function getConversation(id: string) {
  return prisma.conversation.findUnique({
    where: { id },
    select: {
      ...conversationSelect,
      messages: {
        orderBy: [{ createdAt: "asc" }, { id: "asc" }],
        take: 500,
        select: messageSelect,
      },
    },
  });
}

export async function listMessages(conversationId: string, take = 200) {
  return prisma.socialMessage.findMany({
    where: { conversationId },
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    take,
    select: messageSelect,
  });
}

export async function updateConversation(
  id: string,
  input: UpdateConversationInput,
  actor: InboxActor,
): Promise<{ id: string; status: string; unreadCount: number; leadId: string | null; customerId: string | null }> {
  const data: Record<string, unknown> = {};
  if (input.status) data.status = input.status;
  if (input.markRead) data.unreadCount = 0;
  if (input.leadId !== undefined) data.leadId = input.leadId;
  if (input.customerId !== undefined) data.customerId = input.customerId;

  if (Object.keys(data).length === 0) {
    const row = await prisma.conversation.findUniqueOrThrow({
      where: { id },
      select: { id: true, status: true, unreadCount: true, leadId: true, customerId: true },
    });
    return row;
  }

  const before = await prisma.conversation.findUnique({
    where: { id },
    select: { status: true, unreadCount: true, leadId: true, customerId: true },
  });
  if (!before) {
    throw new Error("Conversation not found");
  }

  const row = await prisma.conversation.update({
    where: { id },
    data,
    select: { id: true, status: true, unreadCount: true, leadId: true, customerId: true },
  });

  if (input.status && input.status !== before.status) {
    await recordAudit({
      action: "conversation.updated",
      entityType: "conversation",
      entityId: id,
      userId: actor.id,
      before: { status: before.status },
      after: { status: input.status },
      context: "PATCH /api/messages/[id]",
    });
  }

  return row;
}

export function conversationStatusLabel(status: string): string {
  const map: Record<ConversationStatus, string> = {
    open: "Open",
    closed: "Closed",
    archived: "Archived",
  };
  return map[status as ConversationStatus] ?? status;
}
