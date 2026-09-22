import { randomUUID } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { AppError } from "@/lib/errors";
import { logger } from "@/lib/logger";

export type ApiSuccess<T> = {
  success: true;
  data: T;
  requestId: string;
};

export type ApiFailure = {
  success: false;
  error: {
    code: string;
    message: string;
    details?: unknown;
  };
  requestId: string;
};

export type ApiResponse<T> = ApiSuccess<T> | ApiFailure;

export function apiSuccess<T>(data: T, requestId: string, init?: ResponseInit): NextResponse<ApiSuccess<T>> {
  return NextResponse.json({ success: true, data, requestId }, init);
}

export function apiFailure(
  code: string,
  message: string,
  requestId: string,
  status: number,
  details?: unknown,
): NextResponse<ApiFailure> {
  return NextResponse.json(
    { success: false, error: { code, message, details }, requestId },
    { status },
  );
}

export function getRequestId(req: NextRequest): string {
  const incoming = req.headers.get("x-request-id");
  return incoming && incoming.length <= 128 ? incoming : randomUUID();
}

type RouteContext = { params?: Promise<Record<string, string | string[]>> };

type RouteHandler<C extends RouteContext = RouteContext> = (
  req: NextRequest,
  ctx: C,
) => Promise<Response> | Response;

export function createApiHandler<C extends RouteContext = RouteContext>(
  handler: RouteHandler<C>,
): RouteHandler<C> {
  return async (req: NextRequest, ctx: C) => {
    const requestId = getRequestId(req);
    const startedAt = Date.now();

    try {
      const response = await handler(req, ctx);
      response.headers.set("x-request-id", requestId);

      logger.info(
        {
          requestId,
          method: req.method,
          path: new URL(req.url).pathname,
          status: response.status,
          durationMs: Date.now() - startedAt,
        },
        "api_request",
      );

      return response;
    } catch (error) {
      const appError =
        error instanceof AppError
          ? error
          : new AppError(
              error instanceof Error ? error.message : "Internal server error",
              500,
              "INTERNAL_ERROR",
            );

      if (appError.statusCode >= 500) {
        logger.error(
          {
            requestId,
            method: req.method,
            path: new URL(req.url).pathname,
            err: error,
            durationMs: Date.now() - startedAt,
          },
          "api_error",
        );
      } else {
        logger.warn(
          {
            requestId,
            method: req.method,
            path: new URL(req.url).pathname,
            code: appError.code,
            message: appError.message,
            durationMs: Date.now() - startedAt,
          },
          "api_client_error",
        );
      }

      const message = appError.expose ? appError.message : "Internal server error";
      return apiFailure(appError.code, message, requestId, appError.statusCode, appError.expose ? appError.details : undefined);
    }
  };
}
