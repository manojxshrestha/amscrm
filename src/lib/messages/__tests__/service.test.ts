import { beforeEach, describe, expect, it, vi } from "vitest";

const conversationFindUnique = vi.fn();
const conversationCreate = vi.fn();
const conversationUpdate = vi.fn();
const conversationCount = vi.fn();
const conversationFindMany = vi.fn();
const socialMessageFindFirst = vi.fn();
const socialMessageCreate = vi.fn();
const leadFindFirst = vi.fn();
const leadCreate = vi.fn();
const leadActivityCreate = vi.fn();
const customerFindFirst = vi.fn();
const customerFindUnique = vi.fn();
const contactFindFirst = vi.fn();
const userFindMany = vi.fn();

vi.mock("@/lib/prisma", () => ({
  prisma: {
    conversation: {
      findUnique: (...a: unknown[]) => conversationFindUnique(...a),
      create: (...a: unknown[]) => conversationCreate(...a),
      update: (...a: unknown[]) => conversationUpdate(...a),
      count: (...a: unknown[]) => conversationCount(...a),
      findMany: (...a: unknown[]) => conversationFindMany(...a),
      findUniqueOrThrow: (...a: unknown[]) => conversationFindUnique(...a),
    },
    socialMessage: {
      findFirst: (...a: unknown[]) => socialMessageFindFirst(...a),
      create: (...a: unknown[]) => socialMessageCreate(...a),
      findMany: vi.fn().mockResolvedValue([]),
    },
    lead: {
      findFirst: (...a: unknown[]) => leadFindFirst(...a),
      create: (...a: unknown[]) => leadCreate(...a),
    },
    leadActivity: {
      create: (...a: unknown[]) => leadActivityCreate(...a),
    },
    customer: {
      findFirst: (...a: unknown[]) => customerFindFirst(...a),
      findUnique: (...a: unknown[]) => customerFindUnique(...a),
    },
    contact: {
      findFirst: (...a: unknown[]) => contactFindFirst(...a),
    },
    user: {
      findMany: (...a: unknown[]) => userFindMany(...a),
    },
  },
}));

const recordAudit = vi.fn();
vi.mock("@/lib/audit/service", () => ({
  recordAudit: (...a: unknown[]) => recordAudit(...a),
}));

const notifyMany = vi.fn();
vi.mock("@/lib/notifications/service", () => ({
  notifyMany: (...a: unknown[]) => notifyMany(...a),
}));

vi.mock("@/lib/logger", () => ({
  logger: { warn: vi.fn(), info: vi.fn(), error: vi.fn() },
}));

import { processInboundMessage, listConversations, updateConversation } from "@/lib/messages/service";
import type { ParsedInboundMessage } from "@/lib/messages/parse";

const whatsappMsg: ParsedInboundMessage = {
  channel: "whatsapp",
  channelThreadId: "35799123456",
  channelMessageId: "wamid.1",
  body: "Need boxes",
  contentType: "text",
  contactName: "Maria",
  phone: "35799123456",
  contactAvatarUrl: null,
  sentAtMs: 1727000000000,
  payload: { type: "text" },
};

beforeEach(() => {
  vi.clearAllMocks();
  conversationFindUnique.mockResolvedValue(null);
  conversationCreate.mockImplementation(async (args: { data: Record<string, unknown> }) => ({
    id: "conv_new",
    leadId: args.data.leadId ?? null,
    customerId: args.data.customerId ?? null,
    contactName: args.data.contactName ?? null,
    ...args.data,
  }));
  conversationUpdate.mockResolvedValue({ id: "conv_new" });
  conversationCount.mockResolvedValue(0);
  conversationFindMany.mockResolvedValue([]);
  socialMessageFindFirst.mockResolvedValue(null);
  socialMessageCreate.mockResolvedValue({ id: "msg_1" });
  leadFindFirst.mockResolvedValue(null);
  leadCreate.mockResolvedValue({ id: "lead_new", customerId: null, assignedToId: null });
  leadActivityCreate.mockResolvedValue({});
  customerFindFirst.mockResolvedValue(null);
  customerFindUnique.mockResolvedValue(null);
  contactFindFirst.mockResolvedValue(null);
  userFindMany.mockResolvedValue([]);
  recordAudit.mockResolvedValue(undefined);
  notifyMany.mockResolvedValue(undefined);
});

describe("processInboundMessage", () => {
  it("creates conversation + lead when no phone match", async () => {
    const result = await processInboundMessage(whatsappMsg, { ip: "1.2.3.4" });
    expect(result.createdLead).toBe(true);
    expect(result.deduplicated).toBe(false);
    expect(leadCreate).toHaveBeenCalled();
    expect(conversationCreate).toHaveBeenCalled();
    expect(socialMessageCreate).toHaveBeenCalled();
    expect(result.conversationId).toBe("conv_new");
  });

  it("links existing lead by phone", async () => {
    leadFindFirst.mockResolvedValue({ id: "lead_old", customerId: null, assignedToId: null, title: "Old" });
    const result = await processInboundMessage(whatsappMsg);
    expect(result.createdLead).toBe(false);
    expect(leadCreate).not.toHaveBeenCalled();
    expect(conversationCreate).toHaveBeenCalled();
    const createData = conversationCreate.mock.calls[0][0].data;
    expect(createData.leadId).toBe("lead_old");
    expect(result.leadId).toBe("lead_old");
  });

  it("deduplicates by channelMessageId on existing conversation", async () => {
    conversationFindUnique.mockResolvedValue({
      id: "conv_1",
      leadId: "lead_x",
      customerId: null,
      contactName: "Maria",
    });
    socialMessageFindFirst.mockResolvedValue({ id: "msg_existing" });

    const result = await processInboundMessage(whatsappMsg);
    expect(result.deduplicated).toBe(true);
    expect(result.messageId).toBe("msg_existing");
    expect(socialMessageCreate).not.toHaveBeenCalled();
    expect(conversationCreate).not.toHaveBeenCalled();
  });

  it("handles P2002 race on message create as dedupe", async () => {
    conversationFindUnique.mockResolvedValue(null);
    socialMessageCreate.mockRejectedValue(Object.assign(new Error("unique"), { code: "P2002" }));
    socialMessageFindFirst.mockResolvedValue({ id: "msg_race" });

    const result = await processInboundMessage(whatsappMsg);
    expect(result.deduplicated).toBe(true);
    expect(result.messageId).toBe("msg_race");
  });

  it("notifies inbox users with messages.view", async () => {
    userFindMany.mockResolvedValue([{ id: "u1" }, { id: "u2" }]);
    await processInboundMessage(whatsappMsg);
    expect(notifyMany).toHaveBeenCalledWith(
      ["u1", "u2"],
      expect.objectContaining({ type: "message.received" }),
    );
  });

  it("records audit for accepted social message", async () => {
    await processInboundMessage(whatsappMsg, { ip: "9.9.9.9", requestId: "req1" });
    expect(recordAudit).toHaveBeenCalledWith(
      expect.objectContaining({ action: "webhook.social_message" }),
    );
  });
});

describe("listConversations", () => {
  const baseQuery = {
    page: 1,
    pageSize: 20,
    sort: "lastMessageAt" as const,
    dir: "desc" as const,
  };

  it("counts and returns rows", async () => {
    conversationCount.mockResolvedValue(2);
    conversationFindMany.mockResolvedValue([]);
    const result = await listConversations(baseQuery);
    expect(result.total).toBe(2);
    expect(result.pageCount).toBe(1);
    expect(result.items).toEqual([]);
  });

  it("applies channel filter", async () => {
    await listConversations({ ...baseQuery, channel: "whatsapp" });
    const args = conversationFindMany.mock.calls[0][0] as { where: Record<string, unknown> };
    expect(args.where.channel).toBe("whatsapp");
  });

  it("applies search OR", async () => {
    await listConversations({ ...baseQuery, q: "maria" });
    const args = conversationFindMany.mock.calls[0][0] as { where: { OR: unknown[] } };
    expect(Array.isArray(args.where.OR)).toBe(true);
  });
});

describe("updateConversation", () => {
  it("clears unread when markRead", async () => {
    conversationFindUnique.mockResolvedValue({
      id: "c1",
      status: "open",
      unreadCount: 3,
      leadId: null,
      customerId: null,
    });
    conversationUpdate.mockResolvedValue({ id: "c1", status: "open", unreadCount: 0, leadId: null, customerId: null });

    const row = await updateConversation("c1", { markRead: true }, { id: "u1" });
    expect(conversationUpdate).toHaveBeenCalledWith(
      expect.objectContaining({ data: { unreadCount: 0 } }),
    );
    expect(row.unreadCount).toBe(0);
  });

  it("audits status changes", async () => {
    conversationFindUnique.mockResolvedValue({
      id: "c1",
      status: "open",
      unreadCount: 0,
      leadId: null,
      customerId: null,
    });
    conversationUpdate.mockResolvedValue({ id: "c1", status: "closed", unreadCount: 0, leadId: null, customerId: null });

    await updateConversation("c1", { status: "closed" }, { id: "u1" });
    expect(recordAudit).toHaveBeenCalledWith(
      expect.objectContaining({ action: "conversation.updated" }),
    );
  });
});
