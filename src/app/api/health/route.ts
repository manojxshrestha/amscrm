import { NextRequest } from "next/server";
import { apiSuccess, createApiHandler } from "@/lib/api";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

async function checkDatabase(): Promise<{ status: "up" | "down"; latencyMs?: number }> {
  const startedAt = Date.now();
  try {
    await prisma.$queryRaw`SELECT 1`;
    return { status: "up", latencyMs: Date.now() - startedAt };
  } catch {
    return { status: "down", latencyMs: Date.now() - startedAt };
  }
}

export const GET = createApiHandler(async (req: NextRequest) => {
  const requestId = req.headers.get("x-request-id") ?? crypto.randomUUID();
  const database = await checkDatabase();
  const healthy = database.status === "up";

  return apiSuccess(
    {
      status: healthy ? "ok" : "degraded",
      timestamp: new Date().toISOString(),
      uptimeSeconds: Math.round(process.uptime()),
      checks: {
        database,
      },
    },
    requestId,
    { status: healthy ? 200 : 503 },
  );
});
