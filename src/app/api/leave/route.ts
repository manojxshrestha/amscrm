import { NextRequest } from "next/server";
import { z } from "zod";

import { apiSuccess, createApiHandler, getRequestId } from "@/lib/api";
import { ValidationError } from "@/lib/errors";
import { requirePermission } from "@/lib/rbac/session";
import { createLeaveRequest, listLeaveRequests } from "@/lib/staff/service";
import { createLeaveRequestSchema, listLeaveQuerySchema } from "@/lib/staff/schemas";

export const dynamic = "force-dynamic";

export const GET = createApiHandler(async (req: NextRequest) => {
  const requestId = getRequestId(req);
  const user = await requirePermission("leave.view");

  const url = new URL(req.url);
  const parsed = listLeaveQuerySchema.safeParse(Object.fromEntries(url.searchParams));
  if (!parsed.success) {
    throw new ValidationError("Invalid query", z.treeifyError(parsed.error));
  }

  const result = await listLeaveRequests(parsed.data, {
    userId: user.id,
    canViewAll: user.permissions.includes("leave.manage"),
  });
  return apiSuccess(result, requestId);
});

export const POST = createApiHandler(async (req: NextRequest) => {
  const requestId = getRequestId(req);
  const user = await requirePermission("leave.view");

  const body = await req.json();
  const parsed = createLeaveRequestSchema.safeParse(body);
  if (!parsed.success) {
    throw new ValidationError("Invalid leave request data", z.treeifyError(parsed.error));
  }

  const request = await createLeaveRequest(parsed.data, {
    userId: user.id,
    canViewAll: user.permissions.includes("leave.manage"),
  });
  return apiSuccess(request, requestId, { status: 201 });
});
