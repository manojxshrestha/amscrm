import { NextRequest } from "next/server";
import { z } from "zod";

import { apiSuccess, createApiHandler, getRequestId } from "@/lib/api";
import { ValidationError } from "@/lib/errors";
import { requirePermission } from "@/lib/rbac/session";
import { getProduct, updateProduct } from "@/lib/products/service";
import { updateProductSchema } from "@/lib/products/schemas";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }> };

export const GET = createApiHandler(async (req: NextRequest, ctx: Params) => {
  const requestId = getRequestId(req);
  await requirePermission("products.view");
  const { id } = await ctx.params;

  const product = await getProduct(id);
  return apiSuccess(product, requestId);
});

export const PATCH = createApiHandler(async (req: NextRequest, ctx: Params) => {
  const requestId = getRequestId(req);
  await requirePermission("products.update");
  const { id } = await ctx.params;

  const body = await req.json();
  const parsed = updateProductSchema.safeParse(body);
  if (!parsed.success) {
    throw new ValidationError("Invalid product data", z.treeifyError(parsed.error));
  }

  const product = await updateProduct(id, parsed.data);
  return apiSuccess(product, requestId);
});
