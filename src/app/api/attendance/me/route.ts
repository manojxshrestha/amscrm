import { NextRequest } from "next/server";
import { z } from "zod";

import { apiSuccess, createApiHandler, getRequestId } from "@/lib/api";
import { ValidationError } from "@/lib/errors";
import { requirePermission } from "@/lib/rbac/session";
import {
  getMyAttendanceToday,
  selfCheckIn,
  selfCheckOut,
} from "@/lib/staff/service";
import { selfAttendanceActionSchema } from "@/lib/staff/schemas";

export const dynamic = "force-dynamic";

/**
 * Self punch-clock for the signed-in staff member.
 * GET    — today's status
 * POST   — check in
 * PATCH  — check out
 * Requires attendance.view only (employee role has this); scoped to own staff profile.
 */
export const GET = createApiHandler(async (req: NextRequest) => {
  const requestId = getRequestId(req);
  const user = await requirePermission("attendance.view");
  const status = await getMyAttendanceToday(user.id);
  return apiSuccess(status, requestId);
});

export const POST = createApiHandler(async (req: NextRequest) => {
  const requestId = getRequestId(req);
  const user = await requirePermission("attendance.view");

  const body = await req.json().catch(() => ({}));
  const parsed = selfAttendanceActionSchema.safeParse(body ?? {});
  if (!parsed.success) {
    throw new ValidationError("Invalid check-in data", z.treeifyError(parsed.error));
  }

  const status = await selfCheckIn(user.id, parsed.data);
  return apiSuccess(status, requestId, { status: 201 });
});

export const PATCH = createApiHandler(async (req: NextRequest) => {
  const requestId = getRequestId(req);
  const user = await requirePermission("attendance.view");

  const body = await req.json().catch(() => ({}));
  const parsed = selfAttendanceActionSchema.safeParse(body ?? {});
  if (!parsed.success) {
    throw new ValidationError("Invalid check-out data", z.treeifyError(parsed.error));
  }

  const status = await selfCheckOut(user.id, parsed.data);
  return apiSuccess(status, requestId);
});
