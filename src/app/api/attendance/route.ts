import { NextRequest } from "next/server";
import { z } from "zod";

import { apiSuccess, createApiHandler, getRequestId } from "@/lib/api";
import { ValidationError } from "@/lib/errors";
import { requirePermission } from "@/lib/rbac/session";
import { listAttendance, markAttendance } from "@/lib/staff/service";
import { createAttendanceSchema, listAttendanceQuerySchema } from "@/lib/staff/schemas";

export const dynamic = "force-dynamic";

export const GET = createApiHandler(async (req: NextRequest) => {
  const requestId = getRequestId(req);
  const user = await requirePermission("attendance.view");

  const url = new URL(req.url);
  const parsed = listAttendanceQuerySchema.safeParse(Object.fromEntries(url.searchParams));
  if (!parsed.success) {
    throw new ValidationError("Invalid query", z.treeifyError(parsed.error));
  }

  const result = await listAttendance(parsed.data, {
    userId: user.id,
    canViewAll: user.permissions.includes("attendance.manage"),
  });
  return apiSuccess(result, requestId);
});

export const POST = createApiHandler(async (req: NextRequest) => {
  const requestId = getRequestId(req);
  await requirePermission("attendance.manage");

  const body = await req.json();
  const parsed = createAttendanceSchema.safeParse(body);
  if (!parsed.success) {
    throw new ValidationError("Invalid attendance data", z.treeifyError(parsed.error));
  }

  const attendance = await markAttendance(parsed.data);
  return apiSuccess(attendance, requestId, { status: 201 });
});
