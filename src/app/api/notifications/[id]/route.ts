import { NextRequest } from "next/server";

import { apiSuccess, createApiHandler, getRequestId } from "@/lib/api";
import { NotFoundError } from "@/lib/errors";
import { requireSessionUser } from "@/lib/rbac/session";
import { markRead } from "@/lib/notifications/service";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

/// PATCH /api/notifications/[id] — mark one notification read (own rows only).
export const PATCH = createApiHandler<Ctx>(async (req: NextRequest, ctx) => {
  const requestId = getRequestId(req);
  const user = await requireSessionUser();
  const { id } = await ctx.params;

  const ok = await markRead(user.id, id);
  if (!ok) {
    throw new NotFoundError("Notification not found");
  }
  return apiSuccess({ id, read: true }, requestId);
});
