import { NextRequest } from "next/server";
import { z } from "zod";

import { apiSuccess, createApiHandler, getRequestId } from "@/lib/api";
import { ValidationError } from "@/lib/errors";
import { requirePermission } from "@/lib/rbac/session";
import { correctAttendance } from "@/lib/staff/service";
import { correctAttendanceSchema } from "@/lib/staff/schemas";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }> };

export const PATCH = createApiHandler(async (req: NextRequest, ctx: Params) => {
  const requestId = getRequestId(req);
  const actor = await requirePermission("attendance.manage");
  const { id } = await ctx.params;

  const body = await req.json();
  const parsed = correctAttendanceSchema.safeParse(body);
  if (!parsed.success) {
    throw new ValidationError("Invalid correction data", z.treeifyError(parsed.error));
  }

  const attendance = await correctAttendance(id, parsed.data, { id: actor.id });
  return apiSuccess(attendance, requestId);
});
