import { NextRequest } from "next/server";
import { apiSuccess, createApiHandler, getRequestId } from "@/lib/api";
import { requireSessionUser, toPrincipal } from "@/lib/rbac/session";
import { globalSearchQuerySchema } from "@/lib/search/schemas";
import { globalSearch } from "@/lib/search/service";
import { ValidationError } from "@/lib/errors";
import { z } from "zod";

export const dynamic = "force-dynamic";

export const GET = createApiHandler(async (req: NextRequest) => {
  const requestId = getRequestId(req);
  const user = await requireSessionUser();

  const url = new URL(req.url);
  const parsed = globalSearchQuerySchema.safeParse(
    Object.fromEntries(url.searchParams),
  );
  if (!parsed.success) {
    throw new ValidationError("Invalid query", z.treeifyError(parsed.error));
  }

  const result = await globalSearch(parsed.data, toPrincipal(user));
  return apiSuccess(result, requestId);
});
