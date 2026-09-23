import { NextRequest } from "next/server";
import { z } from "zod";

import { apiSuccess, createApiHandler, getRequestId } from "@/lib/api";
import { ForbiddenError, ValidationError } from "@/lib/errors";
import { requirePermission } from "@/lib/rbac/session";
import { cancelLeave, decideLeave, getLeaveRequest } from "@/lib/staff/service";
import { cancelLeaveSchema, decideLeaveSchema } from "@/lib/staff/schemas";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }> };

export const GET = createApiHandler(async (req: NextRequest, ctx: Params) => {
  const requestId = getRequestId(req);
  const user = await requirePermission("leave.view");
  const { id } = await ctx.params;

  const request = await getLeaveRequest(id, {
    userId: user.id,
    canViewAll: user.permissions.includes("leave.manage"),
  });
  return apiSuccess(request, requestId);
});

export const PATCH = createApiHandler(async (req: NextRequest, ctx: Params) => {
  const requestId = getRequestId(req);
  const user = await requirePermission("leave.view");
  const canManage = user.permissions.includes("leave.manage");
  const { id } = await ctx.params;
  const scope = { userId: user.id, canViewAll: canManage };
  const actor = { id: user.id };

  const body = await req.json();
  const action = (body as { action?: string }).action;

  if (action === "decide") {
    if (!canManage) {
      throw new ForbiddenError("Missing permission: leave.manage");
    }
    const parsed = decideLeaveSchema.safeParse(body);
    if (!parsed.success) {
      throw new ValidationError("Invalid decision data", z.treeifyError(parsed.error));
    }
    const request = await decideLeave(id, parsed.data, actor, scope);
    return apiSuccess(request, requestId);
  }

  if (action === "cancel") {
    // Managers cancel anyone's leave; others only their own (enforced in service via scope).
    const parsed = cancelLeaveSchema.safeParse(body);
    if (!parsed.success) {
      throw new ValidationError("Invalid cancel data", z.treeifyError(parsed.error));
    }
    const request = await cancelLeave(id, parsed.data, actor, scope);
    return apiSuccess(request, requestId);
  }

  throw new ValidationError("Unknown action. Use action=decide or action=cancel");
});
