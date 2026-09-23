import { NextRequest } from "next/server";
import { z } from "zod";

import { apiSuccess, createApiHandler, getRequestId } from "@/lib/api";
import { ValidationError } from "@/lib/errors";
import { requirePermission } from "@/lib/rbac/session";
import { archiveQuote } from "@/lib/quotations/service";

export const dynamic = "force-dynamic";

const archiveSchema = z.object({ archived: z.boolean() });

type Params = { params: Promise<{ id: string }> };

export const PATCH = createApiHandler(async (req: NextRequest, ctx: Params) => {
  const requestId = getRequestId(req);
  const user = await requirePermission("quotations.update");
  const { id } = await ctx.params;

  const body = await req.json();
  const parsed = archiveSchema.safeParse(body);
  if (!parsed.success) {
    throw new ValidationError("Invalid archive data", z.treeifyError(parsed.error));
  }

  const quote = await archiveQuote(id, parsed.data.archived, user);
  return apiSuccess(quote, requestId);
});
