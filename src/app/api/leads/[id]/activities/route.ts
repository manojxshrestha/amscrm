import { NextRequest } from "next/server";
import { z } from "zod";
import { apiSuccess, createApiHandler, getRequestId } from "@/lib/api";
import { ValidationError } from "@/lib/errors";
import { requirePermission } from "@/lib/rbac/session";
import { addLeadActivity, listLeadActivities } from "@/lib/leads/service";
import { createActivitySchema } from "@/lib/leads/schemas";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

export const GET = createApiHandler<Ctx>(async (req: NextRequest, ctx) => {
  const requestId = getRequestId(req);
  const user = await requirePermission("leads.view");
  const { id } = await ctx.params;
  const activities = await listLeadActivities(id, user);
  return apiSuccess(activities, requestId);
});

export const POST = createApiHandler<Ctx>(async (req: NextRequest, ctx) => {
  const requestId = getRequestId(req);
  const actor = await requirePermission("leads.update");
  const { id } = await ctx.params;

  const body = await req.json();
  const parsed = createActivitySchema.safeParse(body);
  if (!parsed.success) {
    throw new ValidationError("Invalid activity", z.treeifyError(parsed.error));
  }

  const activity = await addLeadActivity(id, parsed.data, actor);
  return apiSuccess(activity, requestId, { status: 201 });
});
