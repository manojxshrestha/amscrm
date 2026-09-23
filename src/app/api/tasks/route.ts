import { NextRequest } from "next/server";
import { z } from "zod";

import { apiSuccess, createApiHandler, getRequestId } from "@/lib/api";
import { ValidationError } from "@/lib/errors";
import { requirePermission } from "@/lib/rbac/session";
import { createTask as createTaskService, listTasks } from "@/lib/tasks/service";
import { createTask as createTaskSchema, listTasksQuery } from "@/lib/tasks/schemas";

export const dynamic = "force-dynamic";

export const GET = createApiHandler(async (req: NextRequest) => {
  const requestId = getRequestId(req);
  const user = await requirePermission("tasks.view");

  const url = new URL(req.url);
  const parsed = listTasksQuery.safeParse(Object.fromEntries(url.searchParams));
  if (!parsed.success) {
    throw new ValidationError("Invalid query", z.treeifyError(parsed.error));
  }

  const result = await listTasks(parsed.data, user);
  return apiSuccess(result, requestId);
});

export const POST = createApiHandler(async (req: NextRequest) => {
  const requestId = getRequestId(req);
  const actor = await requirePermission("tasks.create");

  const body = await req.json();
  const parsed = createTaskSchema.safeParse(body);
  if (!parsed.success) {
    throw new ValidationError("Invalid task data", z.treeifyError(parsed.error));
  }

  const task = await createTaskService(parsed.data, actor);
  return apiSuccess(task, requestId, { status: 201 });
});
