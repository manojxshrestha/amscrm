import { NextRequest } from "next/server";
import { z } from "zod";

import { apiSuccess, createApiHandler, getRequestId } from "@/lib/api";
import { ValidationError } from "@/lib/errors";
import { requirePermission } from "@/lib/rbac/session";
import { archiveProduct, setProductActive } from "@/lib/products/service";

export const dynamic = "force-dynamic";

const statusSchema = z.object({
  isActive: z.boolean().optional(),
  archived: z.boolean().optional(),
});

type Params = { params: Promise<{ id: string }> };

export const PATCH = createApiHandler(async (req: NextRequest, ctx: Params) => {
  const requestId = getRequestId(req);
  await requirePermission("products.update");
  const { id } = await ctx.params;

  const body = await req.json();
  const parsed = statusSchema.safeParse(body);
  if (!parsed.success) {
    throw new ValidationError("Invalid status data", z.treeifyError(parsed.error));
  }

  if (parsed.data.archived !== undefined) {
    const product = await archiveProduct(id, parsed.data.archived);
    return apiSuccess(product, requestId);
  }

  if (parsed.data.isActive !== undefined) {
    const product = await setProductActive(id, parsed.data.isActive);
    return apiSuccess(product, requestId);
  }

  throw new ValidationError("Nothing to update: provide isActive or archived");
});
