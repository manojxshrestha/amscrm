import { NextRequest } from "next/server";
import { z } from "zod";

import { apiSuccess, createApiHandler, getRequestId } from "@/lib/api";
import { ValidationError } from "@/lib/errors";
import { requirePermission } from "@/lib/rbac/session";
import { createDepartment, listDepartments } from "@/lib/staff/service";
import { createDepartmentSchema } from "@/lib/staff/schemas";

export const dynamic = "force-dynamic";

export const GET = createApiHandler(async (req: NextRequest) => {
  const requestId = getRequestId(req);
  await requirePermission("staff.view");

  const departments = await listDepartments();
  return apiSuccess(departments, requestId);
});

export const POST = createApiHandler(async (req: NextRequest) => {
  const requestId = getRequestId(req);
  await requirePermission("staff.create");

  const body = await req.json();
  const parsed = createDepartmentSchema.safeParse(body);
  if (!parsed.success) {
    throw new ValidationError("Invalid department data", z.treeifyError(parsed.error));
  }

  const department = await createDepartment(parsed.data);
  return apiSuccess(department, requestId, { status: 201 });
});
