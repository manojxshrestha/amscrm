import { NextRequest } from "next/server";
import { z } from "zod";

import { apiSuccess, createApiHandler, getRequestId } from "@/lib/api";
import { ValidationError } from "@/lib/errors";
import { requirePermission } from "@/lib/rbac/session";
import { addTicketComment, getTicket } from "@/lib/tickets/service";
import { addTicketComment as addTicketCommentSchema } from "@/lib/tickets/schemas";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }> };

export const GET = createApiHandler(async (req: NextRequest, ctx: Params) => {
  const requestId = getRequestId(req);
  const user = await requirePermission("tickets.view");
  const { id } = await ctx.params;

  const ticket = await getTicket(id, user);
  return apiSuccess(ticket.comments, requestId);
});

export const POST = createApiHandler(async (req: NextRequest, ctx: Params) => {
  const requestId = getRequestId(req);
  const actor = await requirePermission("tickets.update");
  const { id } = await ctx.params;

  const body = await req.json();
  const parsed = addTicketCommentSchema.safeParse(body);
  if (!parsed.success) {
    throw new ValidationError("Invalid comment", z.treeifyError(parsed.error));
  }

  const ticket = await addTicketComment(id, parsed.data, actor);
  return apiSuccess(ticket.comments, requestId, { status: 201 });
});
