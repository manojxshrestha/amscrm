import { NextRequest } from "next/server";
import { z } from "zod";

import { apiSuccess, createApiHandler, getRequestId } from "@/lib/api";
import { ValidationError } from "@/lib/errors";
import { requirePermission } from "@/lib/rbac/session";
import { createQuote, listQuotes } from "@/lib/quotations/service";
import { createQuoteSchema, listQuotesQuerySchema } from "@/lib/quotations/schemas";

export const dynamic = "force-dynamic";

export const GET = createApiHandler(async (req: NextRequest) => {
  const requestId = getRequestId(req);
  const user = await requirePermission("quotations.view");

  const url = new URL(req.url);
  const parsed = listQuotesQuerySchema.safeParse(Object.fromEntries(url.searchParams));
  if (!parsed.success) {
    throw new ValidationError("Invalid query", z.treeifyError(parsed.error));
  }

  const result = await listQuotes(parsed.data, user);
  return apiSuccess(result, requestId);
});

export const POST = createApiHandler(async (req: NextRequest) => {
  const requestId = getRequestId(req);
  const actor = await requirePermission("quotations.create");

  const body = await req.json();
  const parsed = createQuoteSchema.safeParse(body);
  if (!parsed.success) {
    throw new ValidationError("Invalid quotation data", z.treeifyError(parsed.error));
  }

  const quote = await createQuote(parsed.data, actor);
  return apiSuccess(quote, requestId, { status: 201 });
});
