import { NextRequest } from "next/server";
import { z } from "zod";

import { apiSuccess, createApiHandler, getRequestId } from "@/lib/api";
import { ValidationError } from "@/lib/errors";
import { requirePermission } from "@/lib/rbac/session";
import { convertQuoteToOrder } from "@/lib/orders/service";
import { convertQuoteSchema } from "@/lib/orders/schemas";

export const dynamic = "force-dynamic";

export const POST = createApiHandler(async (req: NextRequest) => {
  const requestId = getRequestId(req);
  const actor = await requirePermission("orders.create");
  await requirePermission("quotations.view");

  const body = await req.json();
  const parsed = z
    .object({ quoteId: z.string().min(1) })
    .merge(convertQuoteSchema.partial())
    .safeParse(body);
  if (!parsed.success) {
    throw new ValidationError("Invalid conversion data", z.treeifyError(parsed.error));
  }

  const { quoteId, ...rest } = parsed.data;
  const order = await convertQuoteToOrder(
    quoteId,
    {
      deliveryAddressLine1: rest.deliveryAddressLine1,
      deliveryCity: rest.deliveryCity,
      deliveryCountry: rest.deliveryCountry,
      notes: rest.notes,
      requiredDate: rest.requiredDate,
      assignedToId: rest.assignedToId,
    },
    { id: actor.id, permissions: actor.permissions },
  );
  return apiSuccess(order, requestId, { status: 201 });
});
