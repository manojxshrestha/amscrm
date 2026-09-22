import { NextRequest } from "next/server";
import { z } from "zod";

import { apiSuccess, createApiHandler, getRequestId } from "@/lib/api";
import { ValidationError } from "@/lib/errors";
import { requirePermission } from "@/lib/rbac/session";
import { createFile, listFiles } from "@/lib/products/service";
import { createProductFileSchema } from "@/lib/products/schemas";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }> };

export const GET = createApiHandler(async (req: NextRequest, ctx: Params) => {
  const requestId = getRequestId(req);
  await requirePermission("products.view");
  const { id } = await ctx.params;

  const files = await listFiles(id);
  return apiSuccess(files, requestId);
});

export const POST = createApiHandler(async (req: NextRequest, ctx: Params) => {
  const requestId = getRequestId(req);
  await requirePermission("products.update");
  const { id } = await ctx.params;

  const body = await req.json();
  const parsed = createProductFileSchema.safeParse(body);
  if (!parsed.success) {
    throw new ValidationError("Invalid file data", z.treeifyError(parsed.error));
  }

  const file = await createFile(id, parsed.data);
  return apiSuccess(file, requestId, { status: 201 });
});
