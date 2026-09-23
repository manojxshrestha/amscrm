import { NextRequest } from "next/server";
import { z } from "zod";
import { apiSuccess, createApiHandler, getRequestId } from "@/lib/api";
import { ValidationError } from "@/lib/errors";
import { requirePermission } from "@/lib/rbac/session";
import { addCustomerActivity, listCustomerActivities } from "@/lib/customers/service";
import { createCustomerActivitySchema } from "@/lib/customers/schemas";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

export const GET = createApiHandler<Ctx>(async (req: NextRequest, ctx) => {
  const requestId = getRequestId(req);
  const user = await requirePermission("customers.view");
  const { id } = await ctx.params;
  const activities = await listCustomerActivities(id, user);
  return apiSuccess(activities, requestId);
});

export const POST = createApiHandler<Ctx>(async (req: NextRequest, ctx) => {
  const requestId = getRequestId(req);
  const actor = await requirePermission("customers.update");
  const { id } = await ctx.params;

  const body = await req.json();
  const parsed = createCustomerActivitySchema.safeParse(body);
  if (!parsed.success) {
    throw new ValidationError("Invalid activity", z.treeifyError(parsed.error));
  }

  const activity = await addCustomerActivity(id, parsed.data, actor);
  return apiSuccess(activity, requestId, { status: 201 });
});
