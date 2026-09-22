import { describe, expect, it } from "vitest";
import {
  AppError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
  RateLimitError,
  UnauthorizedError,
  ValidationError,
} from "@/lib/errors";

describe("AppError hierarchy", () => {
  it("AppError defaults to 500 and hides message from clients", () => {
    const err = new AppError("secret internal detail");
    expect(err.statusCode).toBe(500);
    expect(err.code).toBe("INTERNAL_ERROR");
    expect(err.expose).toBe(false);
  });

  it("ValidationError is 400 and exposable", () => {
    const err = new ValidationError("bad input", { field: "email" });
    expect(err.statusCode).toBe(400);
    expect(err.code).toBe("VALIDATION_ERROR");
    expect(err.expose).toBe(true);
    expect(err.details).toEqual({ field: "email" });
  });

  it("UnauthorizedError is 401", () => {
    expect(new UnauthorizedError().statusCode).toBe(401);
    expect(new UnauthorizedError().code).toBe("UNAUTHORIZED");
  });

  it("ForbiddenError is 403", () => {
    expect(new ForbiddenError().statusCode).toBe(403);
    expect(new ForbiddenError().code).toBe("FORBIDDEN");
  });

  it("NotFoundError is 404", () => {
    expect(new NotFoundError("Lead not found").statusCode).toBe(404);
    expect(new NotFoundError().message).toBe("Resource not found");
  });

  it("ConflictError is 409", () => {
    expect(new ConflictError().statusCode).toBe(409);
    expect(new ConflictError().code).toBe("CONFLICT");
  });

  it("RateLimitError is 429", () => {
    expect(new RateLimitError().statusCode).toBe(429);
    expect(new RateLimitError().code).toBe("RATE_LIMITED");
  });
});
