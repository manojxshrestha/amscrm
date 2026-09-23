import { NextRequest } from "next/server";
import { z } from "zod";

import { apiSuccess, createApiHandler, getRequestId } from "@/lib/api";
import { ValidationError } from "@/lib/errors";
import { requirePermission } from "@/lib/rbac/session";
import { addTaskComment, getTask } from "@/lib/tasks/service";
import { addTaskComment as addTaskCommentSchema } from "@/lib/tasks/schemas";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }> };

export const GET = createApiHandler(async (req: NextRequest, ctx: Params) => {
  const requestId = getRequestId(req);
  const user = await requirePermission("tasks.view");
  const { id } = await ctx.params;

  const task = await getTask(id, user);
  return apiSuccess(task.comments, requestId);
});

export const POST = createApiHandler(async (req: NextRequest, ctx: Params) => {
  const requestId = getRequestId(req);
  const actor = await requirePermission("tasks.update");
  const { id } = await ctx.params;

  const body = await req.json();
  const parsed = addTaskCommentSchema.safeParse(body);
  if (!parsed.success) {
    throw new ValidationError("Invalid comment", z.treeifyError(parsed.error));
  }

  const task = await addTaskComment(id, parsed.data, actor);
  return apiSuccess(task.comments, requestId, { status: 201 });
});
