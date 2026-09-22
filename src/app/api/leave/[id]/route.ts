import { NextRequest } from "next/server";
import { z } from "zod";

import { apiSuccess, createApiHandler, getRequestId } from "@/lib/api";
import { ValidationError } from "@/lib/errors";
import { requirePermission } from "@/lib/rbac/session";
import { cancelLeave, decideLeave, getLeaveRequest } from "@/lib/staff/service";
import { cancelLeaveSchema, decideLeaveSchema } from "@/lib/staff/schemas";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }> };

export const GET = createApiHandler(async (req: NextRequest, ctx: Params) => {
  const requestId = getRequestId(req);
  await requirePermission("leave.view");
  const { id } = await ctx.params;

  const request = await getLeaveRequest(id);
  return apiSuccess(request, requestId);
});

export const PATCH = createApiHandler(async (req: NextRequest, ctx: Params) => {
  const requestId = getRequestId(req);
  const actor = await requirePermission("leave.manage");
  const { id } = await ctx.params;

  const body = await req.json();
  const action = (body as { action?: string }).action;

  if (action === "decide") {
    const parsed = decideLeaveSchema.safeParse(body);
    if (!parsed.success) {
      throw new ValidationError("Invalid decision data", z.treeifyError(parsed.error));
    }
    const request = await decideLeave(id, parsed.data, { id: actor.id });
    return apiSuccess(request, requestId);
  }

  if (action === "cancel") {
    const parsed = cancelLeaveSchema.safeParse(body);
    if (!parsed.success) {
      throw new ValidationError("Invalid cancel data", z.treeifyError(parsed.error));
    }
    const request = await cancelLeave(id, parsed.data, { id: actor.id });
    return apiSuccess(request, requestId);
  }

  throw new ValidationError("Unknown action. Use action=decide or action=cancel");
});
