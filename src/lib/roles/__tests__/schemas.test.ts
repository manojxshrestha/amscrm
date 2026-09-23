import { describe, expect, it } from "vitest";

import {
  createRoleSchema,
  setRolePermissionsSchema,
  updateRoleSchema,
} from "@/lib/roles/schemas";

describe("role schemas", () => {
  it("accepts a valid create payload", () => {
    const result = createRoleSchema.safeParse({
      name: "sales_coordinator",
      description: "Coordinates sales",
      permissionCodes: ["leads.view", "customers.view"],
    });
    expect(result.success).toBe(true);
  });

  it("rejects invalid role names", () => {
    expect(createRoleSchema.safeParse({ name: "Bad Name" }).success).toBe(false);
    expect(createRoleSchema.safeParse({ name: "1bad" }).success).toBe(false);
    expect(createRoleSchema.safeParse({ name: "UPPER" }).success).toBe(false);
  });

  it("rejects unknown permission codes", () => {
    const result = createRoleSchema.safeParse({
      name: "custom_role",
      permissionCodes: ["not.a.real.permission"],
    });
    expect(result.success).toBe(false);
  });

  it("allows partial update", () => {
    expect(updateRoleSchema.safeParse({ description: "Updated" }).success).toBe(true);
    expect(updateRoleSchema.safeParse({}).success).toBe(true);
  });

  it("requires permission codes array on set permissions", () => {
    expect(setRolePermissionsSchema.safeParse({ permissionCodes: ["audit.view"] }).success).toBe(true);
    expect(setRolePermissionsSchema.safeParse({}).success).toBe(false);
  });
});
