import { NextRequest } from "next/server";
import { timingSafeEqual } from "node:crypto";

import { apiFailure, apiSuccess, createApiHandler, getRequestId } from "@/lib/api";
import { env } from "@/lib/env";
import { runReminderJobs } from "@/lib/jobs/reminders";

export const dynamic = "force-dynamic";

function secretsEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return timingSafeEqual(bufA, bufB);
}

/**
 * Protected internal job trigger for follow-up / quote reminder notifications.
 * Auth: `Authorization: Bearer <CRON_SECRET>` (required; route is disabled without it).
 * Idempotent — safe for external cron or in-process interval to call repeatedly.
 */
export const POST = createApiHandler(async (req: NextRequest) => {
  const requestId = getRequestId(req);

  if (!env.CRON_SECRET) {
    return apiFailure(
      "CRON_DISABLED",
      "CRON_SECRET is not configured",
      requestId,
      503,
    );
  }

  const auth = req.headers.get("authorization") ?? "";
  const token = auth.startsWith("Bearer ") ? auth.slice(7) : "";
  if (!token || !secretsEqual(token, env.CRON_SECRET)) {
    return apiFailure("UNAUTHORIZED", "Invalid job trigger credentials", requestId, 401);
  }

  const result = await runReminderJobs();
  return apiSuccess(result, requestId);
});
