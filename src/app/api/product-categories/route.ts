import { NextRequest } from "next/server";
import { z } from "zod";

import { apiSuccess, createApiHandler, getRequestId } from "@/lib/api";
import { ValidationError } from "@/lib/errors";
import { requirePermission } from "@/lib/rbac/session";
import { createCategory, listCategories } from "@/lib/products/service";
import { createCategorySchema } from "@/lib/products/schemas";

export const dynamic = "force-dynamic";

export const GET = createApiHandler(async (req: NextRequest) => {
  const requestId = getRequestId(req);
  await requirePermission("products.view");

  const url = new URL(req.url);
  const includeInactive = url.searchParams.get("includeInactive") !== "false";
  const categories = await listCategories(includeInactive);
  return apiSuccess(categories, requestId);
});

export const POST = createApiHandler(async (req: NextRequest) => {
  const requestId = getRequestId(req);
  await requirePermission("products.create");

  const body = await req.json();
  const parsed = createCategorySchema.safeParse(body);
  if (!parsed.success) {
    throw new ValidationError("Invalid category data", z.treeifyError(parsed.error));
  }

  const category = await createCategory(parsed.data);
  return apiSuccess(category, requestId, { status: 201 });
});
