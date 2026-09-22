import { NextRequest } from "next/server";
import { z } from "zod";

import { apiSuccess, createApiHandler, getRequestId } from "@/lib/api";
import { ValidationError } from "@/lib/errors";
import { requirePermission } from "@/lib/rbac/session";
import { changeTicketStatus } from "@/lib/tickets/service";
import { changeTicketStatus as changeTicketStatusSchema } from "@/lib/tickets/schemas";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }> };

export const PATCH = createApiHandler(async (req: NextRequest, ctx: Params) => {
  const requestId = getRequestId(req);
  const actor = await requirePermission("tickets.update");
  const { id } = await ctx.params;

  const body = await req.json();
  const parsed = changeTicketStatusSchema.safeParse(body);
  if (!parsed.success) {
    throw new ValidationError("Invalid status data", z.treeifyError(parsed.error));
  }

  const ticket = await changeTicketStatus(id, parsed.data, { id: actor.id });
  return apiSuccess(ticket, requestId);
});
