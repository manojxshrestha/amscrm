import { NextRequest } from "next/server";
import { z } from "zod";

import { apiSuccess, createApiHandler, getRequestId } from "@/lib/api";
import { ValidationError } from "@/lib/errors";
import { requirePermission } from "@/lib/rbac/session";
import { createSpec, listSpecs } from "@/lib/products/service";
import { createSpecSchema } from "@/lib/products/schemas";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }> };

export const GET = createApiHandler(async (req: NextRequest, ctx: Params) => {
  const requestId = getRequestId(req);
  await requirePermission("products.view");
  const { id } = await ctx.params;

  const specs = await listSpecs(id);
  return apiSuccess(specs, requestId);
});

export const POST = createApiHandler(async (req: NextRequest, ctx: Params) => {
  const requestId = getRequestId(req);
  await requirePermission("products.update");
  const { id } = await ctx.params;

  const body = await req.json();
  const parsed = createSpecSchema.safeParse(body);
  if (!parsed.success) {
    throw new ValidationError("Invalid specification data", z.treeifyError(parsed.error));
  }

  const spec = await createSpec(id, parsed.data);
  return apiSuccess(spec, requestId, { status: 201 });
});
