import { describe, expect, it } from "vitest";

import {
  createUserSchema,
  listUsersQuerySchema,
  resetPasswordSchema,
  updateUserSchema,
} from "@/lib/users/schemas";

describe("user schemas", () => {
  it("accepts a valid create payload", () => {
    const result = createUserSchema.safeParse({
      email: "new@amsbox.local",
      name: "New User",
      password: "super-secret-1",
      roleIds: ["r1"],
    });
    expect(result.success).toBe(true);
  });

  it("rejects short passwords", () => {
    const result = createUserSchema.safeParse({
      email: "a@b.com",
      password: "short",
    });
    expect(result.success).toBe(false);
  });

  it("rejects invalid emails", () => {
    expect(createUserSchema.safeParse({ email: "nope", password: "abcdefghij" }).success).toBe(false);
  });

  it("allows optional fields on update", () => {
    expect(updateUserSchema.safeParse({ isActive: false }).success).toBe(true);
    expect(updateUserSchema.safeParse({ name: null }).success).toBe(true);
    expect(updateUserSchema.safeParse({ roleIds: [] }).success).toBe(true);
  });

  it("validates reset password", () => {
    expect(resetPasswordSchema.safeParse({ password: "abcdefghij" }).success).toBe(true);
    expect(resetPasswordSchema.safeParse({ password: "short" }).success).toBe(false);
  });

  it("coerces list query params", () => {
    const result = listUsersQuerySchema.safeParse({ page: "2", limit: "10", status: "active" });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.page).toBe(2);
      expect(result.data.limit).toBe(10);
      expect(result.data.status).toBe("active");
    }
  });
});
