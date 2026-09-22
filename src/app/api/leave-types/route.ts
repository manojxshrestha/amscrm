import { NextRequest } from "next/server";
import { z } from "zod";

import { apiSuccess, createApiHandler, getRequestId } from "@/lib/api";
import { ValidationError } from "@/lib/errors";
import { requirePermission } from "@/lib/rbac/session";
import { createLeaveType, listLeaveTypes } from "@/lib/staff/service";
import { createLeaveTypeSchema } from "@/lib/staff/schemas";

export const dynamic = "force-dynamic";

export const GET = createApiHandler(async (req: NextRequest) => {
  const requestId = getRequestId(req);
  await requirePermission("leave.view");

  const leaveTypes = await listLeaveTypes();
  return apiSuccess(leaveTypes, requestId);
});

export const POST = createApiHandler(async (req: NextRequest) => {
  const requestId = getRequestId(req);
  await requirePermission("leave.manage");

  const body = await req.json();
  const parsed = createLeaveTypeSchema.safeParse(body);
  if (!parsed.success) {
    throw new ValidationError("Invalid leave type data", z.treeifyError(parsed.error));
  }

  const leaveType = await createLeaveType(parsed.data);
  return apiSuccess(leaveType, requestId, { status: 201 });
});
