import { describe, expect, it } from "vitest";
import { filterNavForPermissions, NAV_ITEMS } from "@/lib/nav";

const allPerms = NAV_ITEMS.map((i) => i.permission);

describe("NAV_ITEMS", () => {
  it("has unique hrefs", () => {
    const hrefs = NAV_ITEMS.map((i) => i.href);
    expect(new Set(hrefs).size).toBe(hrefs.length);
  });

  it("all nav items are available (all phases shipped)", () => {
    const available = NAV_ITEMS.filter((i) => i.available).map((i) => i.href);
    expect(available).toEqual([
      "/dashboard",
      "/leads",
      "/inbox",
      "/customers",
      "/products",
      "/quotations",
      "/orders",
      "/tasks",
      "/tickets",
      "/staff",
      "/attendance",
      "/leave",
      "/reports",
      "/notifications",
      "/audit",
      "/settings",
      "/settings/users",
      "/settings/roles",
    ]);
  });

  it("every item has a permission", () => {
    for (const item of NAV_ITEMS) {
      expect(item.permission).toBeTruthy();
    }
  });
});

describe("filterNavForPermissions", () => {
  it("returns only permitted items", () => {
    const result = filterNavForPermissions(NAV_ITEMS, ["dashboard.view", "leads.view"]);
    const hrefs = result.map((i) => i.href);
    expect(hrefs).toContain("/dashboard");
    expect(hrefs).toContain("/leads");
    expect(hrefs).not.toContain("/orders");
    expect(hrefs).not.toContain("/settings");
  });

  it("returns empty for no permissions", () => {
    expect(filterNavForPermissions(NAV_ITEMS, [])).toEqual([]);
  });

  it("denies inactive users", () => {
    expect(filterNavForPermissions(NAV_ITEMS, allPerms, false)).toEqual([]);
  });

  it("super admin sees all nav items", () => {
    const result = filterNavForPermissions(NAV_ITEMS, allPerms, true);
    expect(result.length).toBe(NAV_ITEMS.length);
  });

  it("read-only style user sees view sections only", () => {
    const result = filterNavForPermissions(NAV_ITEMS, [
      "dashboard.view",
      "leads.view",
      "customers.view",
      "reports.view",
    ]);
    const hrefs = result.map((i) => i.href);
    expect(hrefs).toContain("/dashboard");
    expect(hrefs).toContain("/leads");
    expect(hrefs).toContain("/customers");
    expect(hrefs).toContain("/reports");
    expect(hrefs).not.toContain("/settings");
  });
});
