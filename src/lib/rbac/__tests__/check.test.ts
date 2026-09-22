import { describe, expect, it } from "vitest";
import {
  getPermissionCodes,
  hasAllPermissions,
  hasAnyPermission,
  hasPermission,
  normalizePermissions,
  type Principal,
} from "@/lib/rbac/check";

const admin: Principal = {
  permissions: ["leads.view", "leads.create", "orders.view"],
  isActive: true,
};

const inactive: Principal = {
  permissions: ["leads.view"],
  isActive: false,
};

const withObjects: Principal = {
  permissions: [{ code: "dashboard.view" }, { code: "leads.view" }],
  isActive: true,
};

describe("hasPermission", () => {
  it("returns true when permission present", () => {
    expect(hasPermission(admin, "leads.view")).toBe(true);
  });

  it("returns false when permission missing", () => {
    expect(hasPermission(admin, "leads.delete")).toBe(false);
  });

  it("denies inactive principals", () => {
    expect(hasPermission(inactive, "leads.view")).toBe(false);
  });

  it("supports permission objects", () => {
    expect(hasPermission(withObjects, "dashboard.view")).toBe(true);
  });
});

describe("hasAnyPermission / hasAllPermissions", () => {
  it("hasAnyPermission true if one matches", () => {
    expect(hasAnyPermission(admin, ["leads.delete", "leads.create"])).toBe(true);
  });

  it("hasAnyPermission false if none match", () => {
    expect(hasAnyPermission(admin, ["leads.delete", "orders.delete"])).toBe(false);
  });

  it("hasAllPermission requires every permission", () => {
    expect(hasAllPermissions(admin, ["leads.view", "orders.view"])).toBe(true);
    expect(hasAllPermissions(admin, ["leads.view", "orders.delete"])).toBe(false);
  });
});

describe("normalizePermissions / getPermissionCodes", () => {
  it("deduplicates string codes", () => {
    expect(normalizePermissions(["a", "a", "b"])).toEqual(["a", "b"]);
  });

  it("extracts codes from objects", () => {
    expect(getPermissionCodes(withObjects)).toEqual(["dashboard.view", "leads.view"]);
  });
});
