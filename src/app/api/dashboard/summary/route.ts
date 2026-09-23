import { NextRequest } from "next/server";
import { apiSuccess, createApiHandler } from "@/lib/api";
import { ForbiddenError, UnauthorizedError } from "@/lib/errors";
import { buildDashboardSummary } from "@/lib/dashboard/service";
import { toPrincipal } from "@/lib/rbac/session";
import { auth } from "@/auth";
import { hasPermission } from "@/lib/rbac/check";

export const dynamic = "force-dynamic";

export const GET = createApiHandler(async (req: NextRequest) => {
  const requestId = req.headers.get("x-request-id") ?? crypto.randomUUID();

  const session = await auth();
  const sessionUser = session?.user;
  if (!sessionUser?.id || !sessionUser.email || sessionUser.isActive === false) {
    throw new UnauthorizedError();
  }

  const principal = toPrincipal({
    id: sessionUser.id,
    email: sessionUser.email,
    name: sessionUser.name ?? null,
    permissions: sessionUser.permissions ?? [],
    roles: sessionUser.roles ?? [],
    isActive: sessionUser.isActive ?? true,
  });

  if (!hasPermission(principal, "dashboard.view")) {
    throw new ForbiddenError("Missing permission: dashboard.view");
  }

  const summary = await buildDashboardSummary(principal, {
    roles: sessionUser.roles ?? [],
    environment: process.env.NODE_ENV ?? "development",
    userId: sessionUser.id,
  });

  return apiSuccess(summary, requestId);
});
