import { NextRequest } from "next/server";
import { apiSuccess, createApiHandler, getRequestId } from "@/lib/api";
import { requireSessionUser, toPrincipal } from "@/lib/rbac/session";
import { deleteDocument, getDocumentMetadata } from "@/lib/documents/service";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }> };

export const GET = createApiHandler(async (req: NextRequest, ctx: Params) => {
  const requestId = getRequestId(req);
  const user = await requireSessionUser();
  const { id } = await ctx.params;

  const meta = await getDocumentMetadata(id, toPrincipal(user));
  return apiSuccess(meta, requestId);
});

export const DELETE = createApiHandler(async (req: NextRequest, ctx: Params) => {
  const requestId = getRequestId(req);
  const user = await requireSessionUser();
  const { id } = await ctx.params;

  await deleteDocument(id, { id: user.id, principal: toPrincipal(user) });
  return apiSuccess({ id, deleted: true }, requestId);
});

