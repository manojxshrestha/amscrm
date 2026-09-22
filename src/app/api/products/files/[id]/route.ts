import { NextRequest } from "next/server";

import { apiSuccess, createApiHandler, getRequestId } from "@/lib/api";
import { requirePermission } from "@/lib/rbac/session";
import { deleteFile } from "@/lib/products/service";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }> };

export const DELETE = createApiHandler(async (req: NextRequest, ctx: Params) => {
  const requestId = getRequestId(req);
  await requirePermission("products.delete");
  const { id } = await ctx.params;

  const result = await deleteFile(id);
  return apiSuccess(result, requestId);
});
