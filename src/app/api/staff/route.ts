import { NextRequest } from "next/server";
import { z } from "zod";

import { apiSuccess, createApiHandler, getRequestId } from "@/lib/api";
import { ValidationError } from "@/lib/errors";
import { requirePermission } from "@/lib/rbac/session";
import { createStaff, listStaff } from "@/lib/staff/service";
import { createStaffSchema, listStaffQuerySchema } from "@/lib/staff/schemas";

export const dynamic = "force-dynamic";

export const GET = createApiHandler(async (req: NextRequest) => {
  const requestId = getRequestId(req);
  await requirePermission("staff.view");

  const url = new URL(req.url);
  const parsed = listStaffQuerySchema.safeParse(Object.fromEntries(url.searchParams));
  if (!parsed.success) {
    throw new ValidationError("Invalid query", z.treeifyError(parsed.error));
  }

  const result = await listStaff(parsed.data);
  return apiSuccess(result, requestId);
});

export const POST = createApiHandler(async (req: NextRequest) => {
  const requestId = getRequestId(req);
  await requirePermission("staff.create");

  const body = await req.json();
  const parsed = createStaffSchema.safeParse(body);
  if (!parsed.success) {
    throw new ValidationError("Invalid staff data", z.treeifyError(parsed.error));
  }

  const staff = await createStaff(parsed.data);
  return apiSuccess(staff, requestId, { status: 201 });
});
