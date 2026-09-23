import { NextRequest } from "next/server";
import { z } from "zod";

import { apiSuccess, createApiHandler, getRequestId } from "@/lib/api";
import { ValidationError } from "@/lib/errors";
import { requirePermission } from "@/lib/rbac/session";
import { createRole, listRoles } from "@/lib/roles/service";
import { createRoleSchema } from "@/lib/roles/schemas";

export const dynamic = "force-dynamic";

export const GET = createApiHandler(async (req: NextRequest) => {
  const requestId = getRequestId(req);
  await requirePermission("roles.manage");

  const roles = await listRoles();
  return apiSuccess(roles, requestId);
});

export const POST = createApiHandler(async (req: NextRequest) => {
  const requestId = getRequestId(req);
  const actor = await requirePermission("roles.manage");

  const body = await req.json();
  const parsed = createRoleSchema.safeParse(body);
  if (!parsed.success) {
    throw new ValidationError("Invalid role data", z.treeifyError(parsed.error));
  }

  const role = await createRole(parsed.data, {
    id: actor.id,
    email: actor.email,
    requestId,
  });
  return apiSuccess(role, requestId, { status: 201 });
});
