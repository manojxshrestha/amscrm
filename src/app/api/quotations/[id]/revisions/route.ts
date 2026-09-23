import { NextRequest } from "next/server";
import { z } from "zod";

import { apiSuccess, createApiHandler, getRequestId } from "@/lib/api";
import { ValidationError } from "@/lib/errors";
import { requirePermission } from "@/lib/rbac/session";
import { createRevision, listRevisions } from "@/lib/quotations/service";
import { createRevisionSchema } from "@/lib/quotations/schemas";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }> };

export const GET = createApiHandler(async (req: NextRequest, ctx: Params) => {
  const requestId = getRequestId(req);
  const user = await requirePermission("quotations.view");
  const { id } = await ctx.params;

  const revisions = await listRevisions(id, user);
  return apiSuccess(revisions, requestId);
});

export const POST = createApiHandler(async (req: NextRequest, ctx: Params) => {
  const requestId = getRequestId(req);
  const actor = await requirePermission("quotations.update");
  const { id } = await ctx.params;

  const body = await req.json();
  const parsed = createRevisionSchema.safeParse(body);
  if (!parsed.success) {
    throw new ValidationError("Invalid revision data", z.treeifyError(parsed.error));
  }

  const quote = await createRevision(id, parsed.data, actor);
  return apiSuccess(quote, requestId, { status: 201 });
});
