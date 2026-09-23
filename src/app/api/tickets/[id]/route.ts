import { NextRequest } from "next/server";
import { z } from "zod";

import { apiSuccess, createApiHandler, getRequestId } from "@/lib/api";
import { ValidationError } from "@/lib/errors";
import { requirePermission } from "@/lib/rbac/session";
import { deleteTicket, getTicket, updateTicket } from "@/lib/tickets/service";
import { updateTicket as updateTicketSchema } from "@/lib/tickets/schemas";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }> };

export const GET = createApiHandler(async (req: NextRequest, ctx: Params) => {
  const requestId = getRequestId(req);
  const user = await requirePermission("tickets.view");
  const { id } = await ctx.params;

  const ticket = await getTicket(id, user);
  return apiSuccess(ticket, requestId);
});

export const PATCH = createApiHandler(async (req: NextRequest, ctx: Params) => {
  const requestId = getRequestId(req);
  const actor = await requirePermission("tickets.update");
  const { id } = await ctx.params;

  const body = await req.json();
  const parsed = updateTicketSchema.safeParse(body);
  if (!parsed.success) {
    throw new ValidationError("Invalid ticket data", z.treeifyError(parsed.error));
  }

  const ticket = await updateTicket(id, parsed.data, actor);
  return apiSuccess(ticket, requestId);
});

export const DELETE = createApiHandler(async (req: NextRequest, ctx: Params) => {
  const requestId = getRequestId(req);
  const actor = await requirePermission("tickets.delete");
  const { id } = await ctx.params;

  await deleteTicket(id, actor);
  return apiSuccess({ ok: true }, requestId);
});
