import { NextRequest } from "next/server";
import { z } from "zod";

import { apiSuccess, createApiHandler, getRequestId } from "@/lib/api";
import { ValidationError } from "@/lib/errors";
import { requirePermission } from "@/lib/rbac/session";
import { createTicket as createTicketService, listTickets } from "@/lib/tickets/service";
import { createTicket as createTicketSchema, listTicketsQuery } from "@/lib/tickets/schemas";

export const dynamic = "force-dynamic";

export const GET = createApiHandler(async (req: NextRequest) => {
  const requestId = getRequestId(req);
  const user = await requirePermission("tickets.view");

  const url = new URL(req.url);
  const parsed = listTicketsQuery.safeParse(Object.fromEntries(url.searchParams));
  if (!parsed.success) {
    throw new ValidationError("Invalid query", z.treeifyError(parsed.error));
  }

  const result = await listTickets(parsed.data, user);
  return apiSuccess(result, requestId);
});

export const POST = createApiHandler(async (req: NextRequest) => {
  const requestId = getRequestId(req);
  const actor = await requirePermission("tickets.create");

  const body = await req.json();
  const parsed = createTicketSchema.safeParse(body);
  if (!parsed.success) {
    throw new ValidationError("Invalid ticket data", z.treeifyError(parsed.error));
  }

  const ticket = await createTicketService(parsed.data, actor);
  return apiSuccess(ticket, requestId, { status: 201 });
});
