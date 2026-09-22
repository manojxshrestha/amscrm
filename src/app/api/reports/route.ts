import { NextRequest } from "next/server";

import { apiSuccess, createApiHandler, getRequestId } from "@/lib/api";
import { requirePermission } from "@/lib/rbac/session";
import { filterReportsForPermissions, listReportDefinitions } from "@/lib/reports/service";

export const dynamic = "force-dynamic";

export const GET = createApiHandler(async (req: NextRequest) => {
  const requestId = getRequestId(req);
  const user = await requirePermission("reports.view");

  const reports = filterReportsForPermissions(listReportDefinitions(), user.permissions);
  return apiSuccess({ items: reports }, requestId);
});
