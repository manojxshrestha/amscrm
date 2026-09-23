import { NextRequest } from "next/server";
import { apiSuccess, createApiHandler, getRequestId } from "@/lib/api";
import { requirePermission } from "@/lib/rbac/session";
import { listLeadsQuerySchema } from "@/lib/leads/schemas";
import { listLeads, createLead } from "@/lib/leads/service";
import { ValidationError } from "@/lib/errors";
import { z } from "zod";
import { createLeadSchema } from "@/lib/leads/schemas";

export const dynamic = "force-dynamic";

export const GET = createApiHandler(async (req: NextRequest) => {
  const requestId = getRequestId(req);
  const user = await requirePermission("leads.view");

  const url = new URL(req.url);
  const parsed = listLeadsQuerySchema.safeParse(Object.fromEntries(url.searchParams));
  if (!parsed.success) {
    throw new ValidationError("Invalid query", z.treeifyError(parsed.error));
  }

  const result = await listLeads(parsed.data, user);
  return apiSuccess(result, requestId);
});

export const POST = createApiHandler(async (req: NextRequest) => {
  const requestId = getRequestId(req);
  const actor = await requirePermission("leads.create");

  const body = await req.json();
  const parsed = createLeadSchema.safeParse(body);
  if (!parsed.success) {
    throw new ValidationError("Invalid lead data", z.treeifyError(parsed.error));
  }

  const lead = await createLead(parsed.data, actor);
  return apiSuccess(lead, requestId, { status: 201 });
});
