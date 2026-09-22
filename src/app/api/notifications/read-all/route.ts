import { NextRequest } from "next/server";
import { z } from "zod";

import { apiSuccess, createApiHandler, getRequestId } from "@/lib/api";
import { ValidationError } from "@/lib/errors";
import { requireSessionUser } from "@/lib/rbac/session";
import { markAllRead } from "@/lib/notifications/service";
import { markAllReadSchema } from "@/lib/notifications/schemas";

export const dynamic = "force-dynamic";

/// POST /api/notifications/read-all — mark own notifications read.
export const POST = createApiHandler(async (req: NextRequest) => {
  const requestId = getRequestId(req);
  const user = await requireSessionUser();

  const raw = req.headers.get("content-type")?.includes("application/json")
    ? await req.json()
    : {};
  const parsed = markAllReadSchema.safeParse(raw ?? {});
  if (!parsed.success) {
    throw new ValidationError("Invalid body", z.treeifyError(parsed.error));
  }

  const count = await markAllRead(user.id, parsed.data.type);
  return apiSuccess({ updated: count }, requestId);
});
