import { NextRequest } from "next/server";
import { z } from "zod";

import { apiSuccess, createApiHandler, getRequestId } from "@/lib/api";
import { ValidationError } from "@/lib/errors";
import { requirePermission } from "@/lib/rbac/session";
import { deleteQuoteItem, updateQuoteItem } from "@/lib/quotations/service";
import { updateQuoteItemSchema } from "@/lib/quotations/schemas";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }> };

export const PATCH = createApiHandler(async (req: NextRequest, ctx: Params) => {
  const requestId = getRequestId(req);
  const actor = await requirePermission("quotations.update");
  const { id } = await ctx.params;

  const body = await req.json();
  const parsed = updateQuoteItemSchema.safeParse(body);
  if (!parsed.success) {
    throw new ValidationError("Invalid item data", z.treeifyError(parsed.error));
  }

  const quote = await updateQuoteItem(id, parsed.data, { id: actor.id });
  return apiSuccess(quote, requestId);
});

export const DELETE = createApiHandler(async (req: NextRequest, ctx: Params) => {
  const requestId = getRequestId(req);
  const actor = await requirePermission("quotations.update");
  const { id } = await ctx.params;

  const quote = await deleteQuoteItem(id, { id: actor.id });
  return apiSuccess(quote, requestId);
});
