import { NextRequest } from "next/server";
import { z } from "zod";

import { apiSuccess, createApiHandler, getRequestId } from "@/lib/api";
import { ValidationError } from "@/lib/errors";
import { requirePermission } from "@/lib/rbac/session";
import { resetUserPassword } from "@/lib/users/service";
import { resetPasswordSchema } from "@/lib/users/schemas";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }> };

export const POST = createApiHandler(async (req: NextRequest, ctx: Params) => {
  const requestId = getRequestId(req);
  const actor = await requirePermission("users.manage");
  const { id } = await ctx.params;

  const body = await req.json();
  const parsed = resetPasswordSchema.safeParse(body);
  if (!parsed.success) {
    throw new ValidationError("Invalid password data", z.treeifyError(parsed.error));
  }

  const result = await resetUserPassword(id, parsed.data, {
    id: actor.id,
    email: actor.email,
    requestId,
  });
  return apiSuccess(result, requestId);
});
