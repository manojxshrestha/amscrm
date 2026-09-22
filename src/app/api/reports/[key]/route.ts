import { NextRequest } from "next/server";
import { z } from "zod";

import { apiSuccess, createApiHandler, getRequestId } from "@/lib/api";
import { ForbiddenError, ValidationError } from "@/lib/errors";
import { requirePermission } from "@/lib/rbac/session";
import { reportQuery } from "@/lib/reports/schemas";
import { getReportDefinition, runReport } from "@/lib/reports/service";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ key: string }> };

function csvEscape(value: string | number | null): string {
  if (value === null || value === undefined) return "";
  const s = String(value);
  if (/[",\n\r]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export const GET = createApiHandler(async (req: NextRequest, ctx: Params) => {
  const requestId = getRequestId(req);
  const user = await requirePermission("reports.view");
  const { key } = await ctx.params;

  const definition = getReportDefinition(key);
  if (!definition) {
    throw new ValidationError(`Unknown report: ${key}`);
  }
  if (!user.permissions.includes(definition.permission)) {
    throw new ForbiddenError(`Missing permission: ${definition.permission}`);
  }

  const url = new URL(req.url);
  const parsed = reportQuery.safeParse({
    dateFrom: url.searchParams.get("dateFrom") ?? undefined,
    dateTo: url.searchParams.get("dateTo") ?? undefined,
  });
  if (!parsed.success) {
    throw new ValidationError("Invalid query", z.treeifyError(parsed.error));
  }

  const result = await runReport(key, parsed.data);

  if (url.searchParams.get("format") === "csv") {
    if (!user.permissions.includes("reports.export")) {
      throw new ForbiddenError("Missing permission: reports.export");
    }
    const header = definition.columns.map((c) => csvEscape(c.label)).join(",");
    const lines = result.rows.map((row) =>
      definition.columns.map((c) => csvEscape(row[c.key])).join(","),
    );
    const csv = [header, ...lines].join("\r\n");
    return new Response(csv, {
      status: 200,
      headers: {
        "content-type": "text/csv; charset=utf-8",
        "content-disposition": `attachment; filename="${definition.key}.csv"`,
        "x-request-id": requestId,
      },
    });
  }

  return apiSuccess(result, requestId);
});
