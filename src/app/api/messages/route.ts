import { NextRequest } from "next/server";

import { apiSuccess, createApiHandler, getRequestId } from "@/lib/api";
import { requirePermission } from "@/lib/rbac/session";
import { ValidationError } from "@/lib/errors";
import { listConversationsQuery } from "@/lib/messages/schemas";
import { listConversations } from "@/lib/messages/service";

export const dynamic = "force-dynamic";

export const GET = createApiHandler(async (req: NextRequest) => {
  const requestId = getRequestId(req);
  await requirePermission("messages.view");

  const url = new URL(req.url);
  const parsed = listConversationsQuery.safeParse({
    page: url.searchParams.get("page") ?? undefined,
    pageSize: url.searchParams.get("pageSize") ?? undefined,
    q: url.searchParams.get("q") ?? undefined,
    channel: url.searchParams.get("channel") ?? undefined,
    status: url.searchParams.get("status") ?? undefined,
    leadId: url.searchParams.get("leadId") ?? undefined,
    customerId: url.searchParams.get("customerId") ?? undefined,
    sort: url.searchParams.get("sort") ?? undefined,
    dir: url.searchParams.get("dir") ?? undefined,
  });
  if (!parsed.success) {
    throw new ValidationError("Invalid query", parsed.error.issues);
  }

  const result = await listConversations(parsed.data);
  return apiSuccess(result, requestId);
});
