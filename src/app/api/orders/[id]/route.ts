import { NextRequest } from "next/server";
import { z } from "zod";

import { apiSuccess, createApiHandler, getRequestId } from "@/lib/api";
import { ValidationError } from "@/lib/errors";
import { requirePermission } from "@/lib/rbac/session";
import { getOrder, updateOrder } from "@/lib/orders/service";
import { updateOrderSchema } from "@/lib/orders/schemas";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }> };

export const GET = createApiHandler(async (req: NextRequest, ctx: Params) => {
  const requestId = getRequestId(req);
  const user = await requirePermission("orders.view");
  const { id } = await ctx.params;

  const order = await getOrder(id, user);
  return apiSuccess(order, requestId);
});

export const PATCH = createApiHandler(async (req: NextRequest, ctx: Params) => {
  const requestId = getRequestId(req);
  const actor = await requirePermission("orders.update");
  const { id } = await ctx.params;

  const body = await req.json();
  const parsed = updateOrderSchema.safeParse(body);
  if (!parsed.success) {
    throw new ValidationError("Invalid order data", z.treeifyError(parsed.error));
  }

  const order = await updateOrder(id, parsed.data, actor);
  return apiSuccess(order, requestId);
});
