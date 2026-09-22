import { NextRequest } from "next/server";
import { z } from "zod";

import { apiSuccess, createApiHandler, getRequestId } from "@/lib/api";
import { ValidationError } from "@/lib/errors";
import { requirePermission } from "@/lib/rbac/session";
import { deleteDepartment, getDepartment, updateDepartment } from "@/lib/staff/service";
import { updateDepartmentSchema } from "@/lib/staff/schemas";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }> };

export const GET = createApiHandler(async (req: NextRequest, ctx: Params) => {
  const requestId = getRequestId(req);
  await requirePermission("staff.view");
  const { id } = await ctx.params;

  const department = await getDepartment(id);
  return apiSuccess(department, requestId);
});

export const PATCH = createApiHandler(async (req: NextRequest, ctx: Params) => {
  const requestId = getRequestId(req);
  await requirePermission("staff.update");
  const { id } = await ctx.params;

  const body = await req.json();
  const parsed = updateDepartmentSchema.safeParse(body);
  if (!parsed.success) {
    throw new ValidationError("Invalid department data", z.treeifyError(parsed.error));
  }

  const department = await updateDepartment(id, parsed.data);
  return apiSuccess(department, requestId);
});

export const DELETE = createApiHandler(async (req: NextRequest, ctx: Params) => {
  const requestId = getRequestId(req);
  await requirePermission("staff.delete");
  const { id } = await ctx.params;

  await deleteDepartment(id);
  return apiSuccess({ ok: true }, requestId);
});
