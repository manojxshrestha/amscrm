import { NextRequest } from "next/server";
import { z } from "zod";

import { apiSuccess, createApiHandler, getRequestId } from "@/lib/api";
import { ValidationError } from "@/lib/errors";
import { requirePermission } from "@/lib/rbac/session";
import { getStaff, updateStaff } from "@/lib/staff/service";
import { updateStaffSchema } from "@/lib/staff/schemas";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }> };

export const GET = createApiHandler(async (req: NextRequest, ctx: Params) => {
  const requestId = getRequestId(req);
  await requirePermission("staff.view");
  const { id } = await ctx.params;

  const staff = await getStaff(id);
  return apiSuccess(staff, requestId);
});

export const PATCH = createApiHandler(async (req: NextRequest, ctx: Params) => {
  const requestId = getRequestId(req);
  await requirePermission("staff.update");
  const { id } = await ctx.params;

  const body = await req.json();
  const parsed = updateStaffSchema.safeParse(body);
  if (!parsed.success) {
    throw new ValidationError("Invalid staff data", z.treeifyError(parsed.error));
  }

  const staff = await updateStaff(id, parsed.data);
  return apiSuccess(staff, requestId);
});
