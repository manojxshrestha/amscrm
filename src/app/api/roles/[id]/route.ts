import { NextRequest } from "next/server";
import { z } from "zod";

import { apiSuccess, createApiHandler, getRequestId } from "@/lib/api";
import { ValidationError } from "@/lib/errors";
import { requirePermission } from "@/lib/rbac/session";
import { deleteRole, getRole, updateRole } from "@/lib/roles/service";
import { updateRoleSchema } from "@/lib/roles/schemas";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }> };

export const GET = createApiHandler(async (req: NextRequest, ctx: Params) => {
  const requestId = getRequestId(req);
  await requirePermission("roles.manage");
  const { id } = await ctx.params;

  const role = await getRole(id);
  return apiSuccess(role, requestId);
});

export const PATCH = createApiHandler(async (req: NextRequest, ctx: Params) => {
  const requestId = getRequestId(req);
  const actor = await requirePermission("roles.manage");
  const { id } = await ctx.params;

  const body = await req.json();
  const parsed = updateRoleSchema.safeParse(body);
  if (!parsed.success) {
    throw new ValidationError("Invalid role data", z.treeifyError(parsed.error));
  }

  const role = await updateRole(id, parsed.data, {
    id: actor.id,
    email: actor.email,
    requestId,
  });
  return apiSuccess(role, requestId);
});

export const DELETE = createApiHandler(async (req: NextRequest, ctx: Params) => {
  const requestId = getRequestId(req);
  const actor = await requirePermission("roles.manage");
  const { id } = await ctx.params;

  const result = await deleteRole(id, {
    id: actor.id,
    email: actor.email,
    requestId,
  });
  return apiSuccess(result, requestId);
});
