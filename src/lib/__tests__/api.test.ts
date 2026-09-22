import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  apiFailure,
  apiSuccess,
  createApiHandler,
  getRequestId,
} from "@/lib/api";
import { NotFoundError, ValidationError } from "@/lib/errors";

vi.mock("@/lib/logger", () => ({
  logger: {
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
    debug: vi.fn(),
  },
}));

function makeReq(path = "/api/test", headers?: Record<string, string>) {
  return new NextRequest(`http://localhost${path}`, { headers });
}

describe("api helpers", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("apiSuccess returns success envelope with 200", async () => {
    const res = apiSuccess({ ok: true }, "req-1");
    const body = await res.json();
    expect(res.status).toBe(200);
    expect(body).toEqual({ success: true, data: { ok: true }, requestId: "req-1" });
  });

  it("apiFailure returns error envelope with status", async () => {
    const res = apiFailure("NOT_FOUND", "missing", "req-2", 404);
    const body = await res.json();
    expect(res.status).toBe(404);
    expect(body.success).toBe(false);
    expect(body.error.code).toBe("NOT_FOUND");
    expect(body.requestId).toBe("req-2");
  });

  it("getRequestId uses incoming header when valid", () => {
    const id = getRequestId(makeReq("/api/test", { "x-request-id": "abc-123" }));
    expect(id).toBe("abc-123");
  });

  it("getRequestId generates a UUID when header missing", () => {
    const id = getRequestId(makeReq());
    expect(id).toMatch(/^[0-9a-f-]{36}$/i);
  });

  it("createApiHandler passes through successful responses", async () => {
    const handler = createApiHandler(async () => apiSuccess({ hello: "world" }, "x"));
    const res = await handler(makeReq(), {});
    const body = await res.json();
    expect(res.status).toBe(200);
    expect(body.data.hello).toBe("world");
    expect(res.headers.get("x-request-id")).toBeTruthy();
  });

  it("createApiHandler maps AppError to error response", async () => {
    const handler = createApiHandler(async () => {
      throw new ValidationError("Invalid email", { field: "email" });
    });
    const res = await handler(makeReq(), {});
    const body = await res.json();
    expect(res.status).toBe(400);
    expect(body.success).toBe(false);
    expect(body.error.code).toBe("VALIDATION_ERROR");
    expect(body.error.message).toBe("Invalid email");
    expect(body.error.details).toEqual({ field: "email" });
  });

  it("createApiHandler hides internal error messages", async () => {
    const handler = createApiHandler(async () => {
      throw new Error("database password leaked");
    });
    const res = await handler(makeReq(), {});
    const body = await res.json();
    expect(res.status).toBe(500);
    expect(body.error.message).toBe("Internal server error");
    expect(body.error.message).not.toContain("password");
  });

  it("createApiHandler maps NotFoundError to 404", async () => {
    const handler = createApiHandler(async () => {
      throw new NotFoundError("Lead not found");
    });
    const res = await handler(makeReq(), {});
    const body = await res.json();
    expect(res.status).toBe(404);
    expect(body.error.code).toBe("NOT_FOUND");
    expect(body.error.message).toBe("Lead not found");
  });
});
