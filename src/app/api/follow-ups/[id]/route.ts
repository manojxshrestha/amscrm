import { NextRequest } from "next/server";
import { z } from "zod";
import { apiSuccess, createApiHandler, getRequestId } from "@/lib/api";
import { ValidationError } from "@/lib/errors";
import { requirePermission } from "@/lib/rbac/session";
import { updateFollowUp } from "@/lib/leads/service";
import { updateFollowUpSchema } from "@/lib/leads/schemas";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

export const PATCH = createApiHandler<Ctx>(async (req: NextRequest, ctx) => {
  const requestId = getRequestId(req);
  const actor = await requirePermission("leads.update");
  const { id } = await ctx.params;

  const body = await req.json();
  const parsed = updateFollowUpSchema.safeParse(body);
  if (!parsed.success) {
    throw new ValidationError("Invalid follow-up", z.treeifyError(parsed.error));
  }

  const followUp = await updateFollowUp(id, parsed.data, { id: actor.id });
  return apiSuccess(followUp, requestId);
});
