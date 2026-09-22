import { NextRequest } from "next/server";
import { z } from "zod";

import { apiSuccess, createApiHandler, getRequestId } from "@/lib/api";
import { ValidationError } from "@/lib/errors";
import { requirePermission } from "@/lib/rbac/session";
import { changeOrderStatus } from "@/lib/orders/service";
import { changeOrderStatusSchema } from "@/lib/orders/schemas";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }> };

export const PATCH = createApiHandler(async (req: NextRequest, ctx: Params) => {
  const requestId = getRequestId(req);
  const actor = await requirePermission("orders.status.update");
  const { id } = await ctx.params;

  const body = await req.json();
  const parsed = changeOrderStatusSchema.safeParse(body);
  if (!parsed.success) {
    throw new ValidationError("Invalid status data", z.treeifyError(parsed.error));
  }

  const order = await changeOrderStatus(id, parsed.data, { id: actor.id });
  return apiSuccess(order, requestId);
});
