import { NextRequest } from "next/server";
import { z } from "zod";

import { apiSuccess, createApiHandler, getRequestId } from "@/lib/api";
import { ValidationError } from "@/lib/errors";
import { requirePermission } from "@/lib/rbac/session";
import { createProduct, listProducts } from "@/lib/products/service";
import { createProductSchema, productListQuerySchema } from "@/lib/products/schemas";

export const dynamic = "force-dynamic";

export const GET = createApiHandler(async (req: NextRequest) => {
  const requestId = getRequestId(req);
  await requirePermission("products.view");

  const url = new URL(req.url);
  const parsed = productListQuerySchema.safeParse(Object.fromEntries(url.searchParams));
  if (!parsed.success) {
    throw new ValidationError("Invalid query", z.treeifyError(parsed.error));
  }

  const result = await listProducts(parsed.data);
  return apiSuccess(result, requestId);
});

export const POST = createApiHandler(async (req: NextRequest) => {
  const requestId = getRequestId(req);
  await requirePermission("products.create");

  const body = await req.json();
  const parsed = createProductSchema.safeParse(body);
  if (!parsed.success) {
    throw new ValidationError("Invalid product data", z.treeifyError(parsed.error));
  }

  const product = await createProduct(parsed.data);
  return apiSuccess(product, requestId, { status: 201 });
});
