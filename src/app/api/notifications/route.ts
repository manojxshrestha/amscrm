import { NextRequest } from "next/server";
import { z } from "zod";

import { apiSuccess, createApiHandler, getRequestId } from "@/lib/api";
import { ValidationError } from "@/lib/errors";
import { requireSessionUser } from "@/lib/rbac/session";
import { listNotifications } from "@/lib/notifications/service";
import { listNotificationsQuery } from "@/lib/notifications/schemas";

export const dynamic = "force-dynamic";

export const GET = createApiHandler(async (req: NextRequest) => {
  const requestId = getRequestId(req);
  const user = await requireSessionUser();

  const url = new URL(req.url);
  const parsed = listNotificationsQuery.safeParse(Object.fromEntries(url.searchParams));
  if (!parsed.success) {
    throw new ValidationError("Invalid query", z.treeifyError(parsed.error));
  }

  const result = await listNotifications(user.id, parsed.data);
  return apiSuccess(result, requestId);
});
