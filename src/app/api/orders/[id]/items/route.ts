import { NextRequest } from "next/server";
import { z } from "zod";

import { apiSuccess, createApiHandler, getRequestId } from "@/lib/api";
import { ValidationError } from "@/lib/errors";
import { requirePermission } from "@/lib/rbac/session";
import { addOrderItem, getOrder } from "@/lib/orders/service";
import { addOrderItemSchema } from "@/lib/orders/schemas";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }> };

export const GET = createApiHandler(async (req: NextRequest, ctx: Params) => {
  const requestId = getRequestId(req);
  const user = await requirePermission("orders.view");
  const { id } = await ctx.params;

  const order = await getOrder(id, user);
  return apiSuccess(order.items, requestId);
});

export const POST = createApiHandler(async (req: NextRequest, ctx: Params) => {
  const requestId = getRequestId(req);
  const actor = await requirePermission("orders.update");
  const { id } = await ctx.params;

  const body = await req.json();
  const parsed = addOrderItemSchema.safeParse(body);
  if (!parsed.success) {
    throw new ValidationError("Invalid item data", z.treeifyError(parsed.error));
  }

  const order = await addOrderItem(id, parsed.data, actor);
  return apiSuccess(order, requestId, { status: 201 });
});
