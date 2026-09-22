import { NextRequest } from "next/server";
import { z } from "zod";

import { apiSuccess, createApiHandler, getRequestId } from "@/lib/api";
import { ValidationError } from "@/lib/errors";
import { requirePermission } from "@/lib/rbac/session";
import { updateLeaveType } from "@/lib/staff/service";
import { updateLeaveTypeSchema } from "@/lib/staff/schemas";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }> };

export const PATCH = createApiHandler(async (req: NextRequest, ctx: Params) => {
  const requestId = getRequestId(req);
  await requirePermission("leave.manage");
  const { id } = await ctx.params;

  const body = await req.json();
  const parsed = updateLeaveTypeSchema.safeParse(body);
  if (!parsed.success) {
    throw new ValidationError("Invalid leave type data", z.treeifyError(parsed.error));
  }

  const leaveType = await updateLeaveType(id, parsed.data);
  return apiSuccess(leaveType, requestId);
});
