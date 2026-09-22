import { describe, expect, it } from "vitest";
import { PERMISSION_CODES, isPermissionCode } from "@/lib/rbac/permissions";
import { ROLE_SEEDS } from "../../../../prisma/role-seeds";

describe("permission catalog", () => {
  it("has unique codes", () => {
    expect(new Set(PERMISSION_CODES).size).toBe(PERMISSION_CODES.length);
  });

  it("uses resource.action format", () => {
    for (const code of PERMISSION_CODES) {
      expect(code).toMatch(/^[a-z_]+\.[a-z_.]+$/);
    }
  });

  it("isPermissionCode narrows correctly", () => {
    expect(isPermissionCode("leads.view")).toBe(true);
    expect(isPermissionCode("nope.nope")).toBe(false);
  });
});

describe("role seeds", () => {
  it("every role permission exists in catalog", () => {
    const catalog = new Set<string>(PERMISSION_CODES);
    for (const role of ROLE_SEEDS) {
      for (const perm of role.permissions) {
        expect(catalog.has(perm), `${role.name} has unknown ${perm}`).toBe(true);
      }
    }
  });

  it("role names are unique", () => {
    const names = ROLE_SEEDS.map((r) => r.name);
    expect(new Set(names).size).toBe(names.length);
  });

  it("includes core roles", () => {
    const names = ROLE_SEEDS.map((r) => r.name);
    expect(names).toContain("super_admin");
    expect(names).toContain("sales_staff");
    expect(names).toContain("employee");
    expect(names).toContain("read_only");
  });
});
