import { NextRequest } from "next/server";
import { z } from "zod";
import { apiSuccess, createApiHandler, getRequestId } from "@/lib/api";
import { ValidationError } from "@/lib/errors";
import { requirePermission } from "@/lib/rbac/session";
import { getLead, updateLead } from "@/lib/leads/service";
import { updateLeadSchema } from "@/lib/leads/schemas";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

export const GET = createApiHandler<Ctx>(async (req: NextRequest, ctx) => {
  const requestId = getRequestId(req);
  const user = await requirePermission("leads.view");
  const { id } = await ctx.params;
  const lead = await getLead(id, user);
  return apiSuccess(lead, requestId);
});

export const PATCH = createApiHandler<Ctx>(async (req: NextRequest, ctx) => {
  const requestId = getRequestId(req);
  const actor = await requirePermission("leads.update");
  const { id } = await ctx.params;

  const body = await req.json();
  const parsed = updateLeadSchema.safeParse(body);
  if (!parsed.success) {
    throw new ValidationError("Invalid lead data", z.treeifyError(parsed.error));
  }

  const lead = await updateLead(id, parsed.data, actor);
  return apiSuccess(lead, requestId);
});
