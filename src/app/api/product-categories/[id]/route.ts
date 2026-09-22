import { NextRequest } from "next/server";
import { z } from "zod";

import { apiSuccess, createApiHandler, getRequestId } from "@/lib/api";
import { ValidationError } from "@/lib/errors";
import { requirePermission } from "@/lib/rbac/session";
import { updateCategory } from "@/lib/products/service";
import { updateCategorySchema } from "@/lib/products/schemas";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }> };

export const PATCH = createApiHandler(async (req: NextRequest, ctx: Params) => {
  const requestId = getRequestId(req);
  await requirePermission("products.update");
  const { id } = await ctx.params;

  const body = await req.json();
  const parsed = updateCategorySchema.safeParse(body);
  if (!parsed.success) {
    throw new ValidationError("Invalid category data", z.treeifyError(parsed.error));
  }

  const category = await updateCategory(id, parsed.data);
  return apiSuccess(category, requestId);
});
