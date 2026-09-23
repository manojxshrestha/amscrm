import { NextRequest } from "next/server";
import { z } from "zod";

import { apiSuccess, createApiHandler, getRequestId } from "@/lib/api";
import { ValidationError } from "@/lib/errors";
import { requirePermission } from "@/lib/rbac/session";
import { setRolePermissions } from "@/lib/roles/service";
import { setRolePermissionsSchema } from "@/lib/roles/schemas";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }> };

export const PUT = createApiHandler(async (req: NextRequest, ctx: Params) => {
  const requestId = getRequestId(req);
  const actor = await requirePermission("roles.manage");
  const { id } = await ctx.params;

  const body = await req.json();
  const parsed = setRolePermissionsSchema.safeParse(body);
  if (!parsed.success) {
    throw new ValidationError("Invalid permissions payload", z.treeifyError(parsed.error));
  }

  const role = await setRolePermissions(id, parsed.data, {
    id: actor.id,
    email: actor.email,
    requestId,
  });
  return apiSuccess(role, requestId);
});
