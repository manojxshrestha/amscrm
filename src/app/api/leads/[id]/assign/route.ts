import { NextRequest } from "next/server";
import { z } from "zod";
import { apiSuccess, createApiHandler, getRequestId } from "@/lib/api";
import { ValidationError } from "@/lib/errors";
import { requirePermission } from "@/lib/rbac/session";
import { assignLead } from "@/lib/leads/service";
import { assignLeadSchema } from "@/lib/leads/schemas";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

export const POST = createApiHandler<Ctx>(async (req: NextRequest, ctx) => {
  const requestId = getRequestId(req);
  const actor = await requirePermission("leads.assign");
  const { id } = await ctx.params;

  const body = await req.json();
  const parsed = assignLeadSchema.safeParse(body);
  if (!parsed.success) {
    throw new ValidationError("Invalid assignment", z.treeifyError(parsed.error));
  }

  const lead = await assignLead(id, parsed.data, { id: actor.id });
  return apiSuccess(lead, requestId);
});
