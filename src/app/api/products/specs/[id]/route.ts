import { NextRequest } from "next/server";
import { z } from "zod";

import { apiSuccess, createApiHandler, getRequestId } from "@/lib/api";
import { ValidationError } from "@/lib/errors";
import { requirePermission } from "@/lib/rbac/session";
import { deleteSpec, updateSpec } from "@/lib/products/service";
import { updateSpecSchema } from "@/lib/products/schemas";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }> };

export const PATCH = createApiHandler(async (req: NextRequest, ctx: Params) => {
  const requestId = getRequestId(req);
  await requirePermission("products.update");
  const { id } = await ctx.params;

  const body = await req.json();
  const parsed = updateSpecSchema.safeParse(body);
  if (!parsed.success) {
    throw new ValidationError("Invalid specification data", z.treeifyError(parsed.error));
  }

  const spec = await updateSpec(id, parsed.data);
  return apiSuccess(spec, requestId);
});

export const DELETE = createApiHandler(async (req: NextRequest, ctx: Params) => {
  const requestId = getRequestId(req);
  await requirePermission("products.delete");
  const { id } = await ctx.params;

  const result = await deleteSpec(id);
  return apiSuccess(result, requestId);
});
