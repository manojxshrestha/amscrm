import { NextRequest } from "next/server";

import { apiSuccess, createApiHandler, getRequestId } from "@/lib/api";
import { NotFoundError, ValidationError } from "@/lib/errors";
import { requirePermission } from "@/lib/rbac/session";
import { updateConversation } from "@/lib/messages/schemas";
import { getConversation, updateConversation as updateConv } from "@/lib/messages/service";
import { z } from "zod";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }> };

export const GET = createApiHandler(async (req: NextRequest, ctx: Params) => {
  const requestId = getRequestId(req);
  await requirePermission("messages.view");
  const { id } = await ctx.params;

  const conversation = await getConversation(id);
  if (!conversation) throw new NotFoundError("Conversation not found");

  // Clear unread when opening the thread
  if (conversation.unreadCount > 0) {
    await updateConv(id, { markRead: true }, { id: "system" });
    conversation.unreadCount = 0;
  }

  return apiSuccess(conversation, requestId);
});

export const PATCH = createApiHandler(async (req: NextRequest, ctx: Params) => {
  const requestId = getRequestId(req);
  const user = await requirePermission("messages.view");
  const { id } = await ctx.params;

  const existing = await getConversation(id);
  if (!existing) throw new NotFoundError("Conversation not found");

  const canManage = user.permissions.includes("messages.manage");
  const body = await req.json();
  const parsed = updateConversation.safeParse(body);
  if (!parsed.success) {
    throw new ValidationError("Invalid conversation update", z.treeifyError(parsed.error));
  }

  // Status changes require messages.manage; markRead/linking allowed for viewers.
  if (parsed.data.status && !canManage) {
    throw new ValidationError("Missing permission: messages.manage");
  }

  const row = await updateConv(id, parsed.data, { id: user.id });
  return apiSuccess(row, requestId);
});
