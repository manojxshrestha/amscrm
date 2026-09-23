import { NextRequest } from "next/server";
import { z } from "zod";

import { apiSuccess, createApiHandler, getRequestId } from "@/lib/api";
import { ValidationError } from "@/lib/errors";
import { requirePermission } from "@/lib/rbac/session";
import { deleteTask, getTask, updateTask } from "@/lib/tasks/service";
import { updateTask as updateTaskSchema } from "@/lib/tasks/schemas";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }> };

export const GET = createApiHandler(async (req: NextRequest, ctx: Params) => {
  const requestId = getRequestId(req);
  const user = await requirePermission("tasks.view");
  const { id } = await ctx.params;

  const task = await getTask(id, user);
  return apiSuccess(task, requestId);
});

export const PATCH = createApiHandler(async (req: NextRequest, ctx: Params) => {
  const requestId = getRequestId(req);
  const actor = await requirePermission("tasks.update");
  const { id } = await ctx.params;

  const body = await req.json();
  const parsed = updateTaskSchema.safeParse(body);
  if (!parsed.success) {
    throw new ValidationError("Invalid task data", z.treeifyError(parsed.error));
  }

  const task = await updateTask(id, parsed.data, actor);
  return apiSuccess(task, requestId);
});

export const DELETE = createApiHandler(async (req: NextRequest, ctx: Params) => {
  const requestId = getRequestId(req);
  const actor = await requirePermission("tasks.delete");
  const { id } = await ctx.params;

  await deleteTask(id, actor);
  return apiSuccess({ ok: true }, requestId);
});
