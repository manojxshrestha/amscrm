import { NextRequest } from "next/server";
import { z } from "zod";

import { apiSuccess, createApiHandler, getRequestId } from "@/lib/api";
import { ValidationError } from "@/lib/errors";
import { requirePermission } from "@/lib/rbac/session";
import { changeQuoteStatus } from "@/lib/quotations/service";
import { changeQuoteStatusSchema } from "@/lib/quotations/schemas";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }> };

export const PATCH = createApiHandler(async (req: NextRequest, ctx: Params) => {
  const requestId = getRequestId(req);
  const actor = await requirePermission("quotations.update");
  const { id } = await ctx.params;

  const body = await req.json();
  const parsed = changeQuoteStatusSchema.safeParse(body);
  if (!parsed.success) {
    throw new ValidationError("Invalid status data", z.treeifyError(parsed.error));
  }

  // Approve/accept requires quotations.approve permission.
  if (parsed.data.status === "accepted" || parsed.data.status === "rejected") {
    await requirePermission("quotations.approve");
  }
  if (parsed.data.status === "sent") {
    await requirePermission("quotations.send");
  }

  const quote = await changeQuoteStatus(id, parsed.data, { id: actor.id });
  return apiSuccess(quote, requestId);
});
