import { NextRequest } from "next/server";
import { z } from "zod";

import { apiSuccess, createApiHandler, getRequestId } from "@/lib/api";
import { ValidationError } from "@/lib/errors";
import { requirePermission } from "@/lib/rbac/session";
import { createUser, listUsers } from "@/lib/users/service";
import { createUserSchema, listUsersQuerySchema } from "@/lib/users/schemas";

export const dynamic = "force-dynamic";

export const GET = createApiHandler(async (req: NextRequest) => {
  const requestId = getRequestId(req);
  await requirePermission("users.manage");

  const url = new URL(req.url);
  const parsed = listUsersQuerySchema.safeParse({
    page: url.searchParams.get("page") ?? "1",
    limit: url.searchParams.get("limit") ?? "20",
    search: url.searchParams.get("search") ?? undefined,
    roleId: url.searchParams.get("roleId") ?? undefined,
    status: url.searchParams.get("status") ?? undefined,
    sort: url.searchParams.get("sort") ?? "createdAt",
    dir: url.searchParams.get("dir") ?? "desc",
  });
  if (!parsed.success) {
    throw new ValidationError("Invalid query", z.treeifyError(parsed.error));
  }

  const result = await listUsers(parsed.data);
  return apiSuccess(result, requestId);
});

export const POST = createApiHandler(async (req: NextRequest) => {
  const requestId = getRequestId(req);
  const actor = await requirePermission("users.manage");

  const body = await req.json();
  const parsed = createUserSchema.safeParse(body);
  if (!parsed.success) {
    throw new ValidationError("Invalid user data", z.treeifyError(parsed.error));
  }

  const user = await createUser(parsed.data, {
    id: actor.id,
    email: actor.email,
    requestId,
  });
  return apiSuccess(user, requestId, { status: 201 });
});
