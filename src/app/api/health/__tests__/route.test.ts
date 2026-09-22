import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const queryRaw = vi.fn();

vi.mock("@/lib/prisma", () => ({
  prisma: {
    $queryRaw: (...args: unknown[]) => queryRaw(...args),
  },
}));

vi.mock("@/lib/logger", () => ({
  logger: {
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
    debug: vi.fn(),
  },
}));

describe("GET /api/health", () => {
  beforeEach(() => {
    queryRaw.mockReset();
  });

  it("returns 200 when database is reachable", async () => {
    queryRaw.mockResolvedValue([{ "?column?": 1 }]);
    const { GET } = await import("@/app/api/health/route");

    const res = await GET(new NextRequest("http://localhost/api/health"), {});
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body.success).toBe(true);
    expect(body.data.status).toBe("ok");
    expect(body.data.checks.database.status).toBe("up");
    expect(body.requestId).toBeTruthy();
    expect(res.headers.get("x-request-id")).toBeTruthy();
  });

  it("returns 503 when database is down", async () => {
    queryRaw.mockRejectedValue(new Error("connection refused"));
    const { GET } = await import("@/app/api/health/route");

    const res = await GET(new NextRequest("http://localhost/api/health"), {});
    const body = await res.json();

    expect(res.status).toBe(503);
    expect(body.success).toBe(true);
    expect(body.data.status).toBe("degraded");
    expect(body.data.checks.database.status).toBe("down");
  });

  it("sets x-request-id header from incoming request", async () => {
    queryRaw.mockResolvedValue([]);
    const { GET } = await import("@/app/api/health/route");

    const res = await GET(
      new NextRequest("http://localhost/api/health", {
        headers: { "x-request-id": "test-req-123" },
      }),
      {},
    );

    expect(res.headers.get("x-request-id")).toBe("test-req-123");
  });
});
