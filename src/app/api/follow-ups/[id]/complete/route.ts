import { NextRequest } from "next/server";
import { apiSuccess, createApiHandler, getRequestId } from "@/lib/api";
import { requirePermission } from "@/lib/rbac/session";
import { updateFollowUp } from "@/lib/leads/service";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

export const POST = createApiHandler<Ctx>(async (req: NextRequest, ctx) => {
  const requestId = getRequestId(req);
  const actor = await requirePermission("leads.update");
  const { id } = await ctx.params;

  const followUp = await updateFollowUp(id, { status: "completed" }, { id: actor.id });
  return apiSuccess(followUp, requestId);
});
