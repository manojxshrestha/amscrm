import { NextRequest } from "next/server";
import { z } from "zod";

import { apiSuccess, createApiHandler, getRequestId } from "@/lib/api";
import { ValidationError } from "@/lib/errors";
import { requirePermission } from "@/lib/rbac/session";
import { addQuoteItem, getQuote } from "@/lib/quotations/service";
import { addQuoteItemSchema } from "@/lib/quotations/schemas";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }> };

export const GET = createApiHandler(async (req: NextRequest, ctx: Params) => {
  const requestId = getRequestId(req);
  const user = await requirePermission("quotations.view");
  const { id } = await ctx.params;

  const quote = await getQuote(id, user);
  return apiSuccess(quote.items, requestId);
});

export const POST = createApiHandler(async (req: NextRequest, ctx: Params) => {
  const requestId = getRequestId(req);
  const actor = await requirePermission("quotations.update");
  const { id } = await ctx.params;

  const body = await req.json();
  const parsed = addQuoteItemSchema.safeParse(body);
  if (!parsed.success) {
    throw new ValidationError("Invalid item data", z.treeifyError(parsed.error));
  }

  const quote = await addQuoteItem(id, parsed.data, actor);
  return apiSuccess(quote, requestId, { status: 201 });
});
