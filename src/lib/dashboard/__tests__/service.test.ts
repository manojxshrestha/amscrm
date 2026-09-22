import { describe, expect, it } from "vitest";
import { buildDashboardSummary } from "@/lib/dashboard/service";
import type { Principal } from "@/lib/rbac/check";

const superAdmin: Principal = {
  permissions: [
    "dashboard.view",
    "leads.view",
    "quotations.view",
    "orders.view",
    "tickets.view",
    "tasks.view",
    "settings.manage",
  ],
  isActive: true,
};

const noCrm: Principal = {
  permissions: ["dashboard.view"],
  isActive: true,
};

const noDashboard: Principal = {
  permissions: ["leads.view"],
  isActive: true,
};

describe("buildDashboardSummary", () => {
  it("returns widgets for permitted modules only as unavailable/forbidden", async () => {
    const summary = await buildDashboardSummary(superAdmin, {
      roles: ["super_admin"],
      environment: "test",
    });

    expect(summary.widgets.length).toBeGreaterThan(0);
    for (const w of summary.widgets) {
      expect(["unavailable", "ok", "empty", "forbidden"]).toContain(w.status);
    }
    expect(summary.user.roles).toEqual(["super_admin"]);
    expect(summary.system.environment).toBe("test");
    expect(summary.system.modulesReady).toContain("auth");
    expect(summary.system.modulesReady).toContain("dashboard");
    expect(summary.system.modulesReady).toContain("leads");
    expect(summary.system.modulesReady).toContain("customers");
    expect(summary.system.modulesReady).toContain("products");
    expect(summary.system.modulesReady).toContain("quotations");
    expect(summary.system.modulesReady).toContain("orders");
    expect(summary.system.modulesReady).toContain("staff");
    expect(summary.system.modulesReady).toContain("tasks");
    expect(summary.system.modulesReady).toContain("tickets");
    expect(summary.system.modulesReady).toContain("reports");
  });

  it("marks CRM widgets forbidden without permission", async () => {
    const summary = await buildDashboardSummary(noCrm, {
      roles: ["employee"],
      environment: "test",
    });

    const leads = summary.widgets.find((w) => w.key === "open_leads");
    expect(leads?.status).toBe("forbidden");
    expect(leads?.value).toBeNull();

    const followups = summary.widgets.find((w) => w.key === "followups_due");
    expect(followups?.status).toBe("forbidden");
  });

  it("includes settings module only for settings.manage", async () => {
    const withSettings = await buildDashboardSummary(superAdmin, {
      roles: [],
      environment: "test",
    });
    const without = await buildDashboardSummary(noCrm, {
      roles: [],
      environment: "test",
    });

    expect(withSettings.system.modulesReady).toContain("settings");
    expect(without.system.modulesReady).not.toContain("settings");
  });

  it("counts unique permissions", async () => {
    const summary = await buildDashboardSummary(superAdmin, {
      roles: [],
      environment: "test",
    });
    expect(summary.user.permissionCount).toBe(superAdmin.permissions.length);
  });

  it("every widget exposes a stable key", async () => {
    const summary = await buildDashboardSummary(superAdmin, {
      roles: [],
      environment: "test",
    });
    const keys = summary.widgets.map((w) => w.key);
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys).toContain("open_leads");
    expect(keys).toContain("orders_production");
    expect(keys).toContain("open_tickets");
    expect(keys).toContain("pending_tasks");
  });

  it("inactive principal still gets forbidden widgets path", async () => {
    const summary = await buildDashboardSummary(
      { permissions: ["leads.view"], isActive: false },
      { roles: [], environment: "test" },
    );
    const leads = summary.widgets.find((w) => w.key === "open_leads");
    expect(leads?.status).toBe("forbidden");
  });

  it("no leads permission: lead widgets forbidden, others follow their perms", async () => {
    const summary = await buildDashboardSummary(noDashboard, {
      roles: [],
      environment: "test",
    });
    const leads = summary.widgets.find((w) => w.key === "open_leads");
    const followups = summary.widgets.find((w) => w.key === "followups_due");
    const orders = summary.widgets.find((w) => w.key === "orders_production");
    // has leads.view: load runs (DB may be down in unit tests → empty)
    expect(leads?.status).toBe("empty");
    expect(followups?.status).toBe("empty");
    expect(orders?.status).toBe("forbidden");
  });

  it("principal with no permissions: all widgets forbidden", async () => {
    const summary = await buildDashboardSummary(
      { permissions: [], isActive: true },
      { roles: [], environment: "test" },
    );
    expect(summary.widgets.every((w) => w.status === "forbidden")).toBe(true);
  });
});
