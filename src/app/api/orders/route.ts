import { NextRequest } from "next/server";
import { z } from "zod";

import { apiSuccess, createApiHandler, getRequestId } from "@/lib/api";
import { ValidationError } from "@/lib/errors";
import { requirePermission } from "@/lib/rbac/session";
import { createOrder, listOrders } from "@/lib/orders/service";
import { createOrderSchema, listOrdersQuerySchema } from "@/lib/orders/schemas";

export const dynamic = "force-dynamic";

export const GET = createApiHandler(async (req: NextRequest) => {
  const requestId = getRequestId(req);
  const user = await requirePermission("orders.view");

  const url = new URL(req.url);
  const parsed = listOrdersQuerySchema.safeParse(Object.fromEntries(url.searchParams));
  if (!parsed.success) {
    throw new ValidationError("Invalid query", z.treeifyError(parsed.error));
  }

  const result = await listOrders(parsed.data, user);
  return apiSuccess(result, requestId);
});

export const POST = createApiHandler(async (req: NextRequest) => {
  const requestId = getRequestId(req);
  const actor = await requirePermission("orders.create");

  const body = await req.json();
  const parsed = createOrderSchema.safeParse(body);
  if (!parsed.success) {
    throw new ValidationError("Invalid order data", z.treeifyError(parsed.error));
  }

  const order = await createOrder(parsed.data, actor);
  return apiSuccess(order, requestId, { status: 201 });
});
