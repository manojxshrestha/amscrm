import { NextRequest } from "next/server";
import { z } from "zod";

import { apiSuccess, createApiHandler, getRequestId } from "@/lib/api";
import { ValidationError } from "@/lib/errors";
import { requirePermission } from "@/lib/rbac/session";
import { getUser, updateUser } from "@/lib/users/service";
import { updateUserSchema } from "@/lib/users/schemas";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }> };

export const GET = createApiHandler(async (_req: NextRequest, ctx: Params) => {
  const requestId = getRequestId(_req);
  await requirePermission("users.manage");
  const { id } = await ctx.params;

  const user = await getUser(id);
  return apiSuccess(user, requestId);
});

export const PATCH = createApiHandler(async (req: NextRequest, ctx: Params) => {
  const requestId = getRequestId(req);
  const actor = await requirePermission("users.manage");
  const { id } = await ctx.params;

  const body = await req.json();
  const parsed = updateUserSchema.safeParse(body);
  if (!parsed.success) {
    throw new ValidationError("Invalid user data", z.treeifyError(parsed.error));
  }

  const user = await updateUser(id, parsed.data, {
    id: actor.id,
    email: actor.email,
    requestId,
  });
  return apiSuccess(user, requestId);
});
