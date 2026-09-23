import { beforeEach, describe, expect, it, vi } from "vitest";

const followUpCount = vi.fn();

vi.mock("@/lib/prisma", () => ({
  prisma: {
    followUp: {
      count: (...a: unknown[]) => followUpCount(...a),
    },
    lead: {
      count: vi.fn().mockResolvedValue(0),
      findMany: vi.fn().mockResolvedValue([]),
    },
    order: {
      count: vi.fn().mockResolvedValue(0),
      aggregate: vi.fn().mockResolvedValue({ _sum: { total: 0 } }),
      groupBy: vi.fn().mockResolvedValue([]),
      findMany: vi.fn().mockResolvedValue([]),
    },
    customer: {
      count: vi.fn().mockResolvedValue(0),
      findMany: vi.fn().mockResolvedValue([]),
    },
    ticket: {
      count: vi.fn().mockResolvedValue(0),
    },
    task: {
      count: vi.fn().mockResolvedValue(0),
    },
    quotation: {},
    quote: {
      count: vi.fn().mockResolvedValue(0),
      findMany: vi.fn().mockResolvedValue([]),
    },
  },
}));

vi.mock("@/lib/audit/service", () => ({
  recordAudit: vi.fn(),
}));

const notifyFn = vi.fn();
vi.mock("@/lib/notifications/service", () => ({
  notify: (...a: unknown[]) => notifyFn(...a),
}));

import { countFollowUpsDueToday, countFollowUpsOverdue } from "@/lib/leads/service";
import { buildDashboardSummary } from "@/lib/dashboard/service";
import type { Principal } from "@/lib/rbac/check";
import { ROLE_SEEDS } from "../../../../prisma/role-seeds";

function scopeFor(roleName: string, id: string) {
  const role = ROLE_SEEDS.find((r) => r.name === roleName);
  if (!role) throw new Error(`missing role ${roleName}`);
  return { id, permissions: role.permissions, isActive: true };
}

beforeEach(() => {
  vi.clearAllMocks();
  followUpCount.mockResolvedValue(0);
});

describe("countFollowUpsOverdue", () => {
  it("counts pending follow-ups with dueDate before start of day", async () => {
    followUpCount.mockResolvedValue(3);
    const now = new Date("2026-09-23T15:00:00.000Z");
    await expect(countFollowUpsOverdue(now)).resolves.toBe(3);

    const args = followUpCount.mock.calls[0]?.[0] as {
      where: { status: string; dueDate: { lt: Date } };
    };
    expect(args.where.status).toBe("pending");
    expect(args.where.dueDate.lt.getHours()).toBe(0);
    expect(args.where.dueDate.lt.getMinutes()).toBe(0);
  });

  it("does not wrap where for leads.view.all", async () => {
    await countFollowUpsOverdue(new Date(), scopeFor("sales_manager", "m1"));
    const args = followUpCount.mock.calls[0]?.[0] as { where: object };
    expect(args.where).not.toHaveProperty("AND");
  });

  it("applies ownership AND filter for sales_staff", async () => {
    await countFollowUpsOverdue(new Date(), scopeFor("sales_staff", "s1"));
    const args = followUpCount.mock.calls[0]?.[0] as {
      where: { AND: unknown[] };
    };
    expect(args.where.AND).toHaveLength(2);
    expect(args.where.AND[1]).toMatchObject({
      OR: expect.arrayContaining([
        { assignedToId: "s1" },
        { createdById: "s1" },
      ]),
    });
  });

  it("countFollowUpsDueToday still uses start-of-day range", async () => {
    followUpCount.mockResolvedValue(5);
    await expect(countFollowUpsDueToday(new Date("2026-09-23T10:00:00.000Z"))).resolves.toBe(
      5,
    );
    const args = followUpCount.mock.calls[0]?.[0] as {
      where: { dueDate: { gte: Date; lte: Date } };
    };
    expect(args.where.dueDate.gte.getHours()).toBe(0);
    expect(args.where.dueDate.lte.getHours()).toBe(23);
  });
});

describe("dashboard followups_overdue widget", () => {
  const admin: Principal = {
    permissions: [
      "dashboard.view",
      "leads.view",
      "quotations.view",
      "orders.view",
      "tickets.view",
      "tasks.view",
      "customers.view",
      "staff.view",
      "leave.view",
      "settings.manage",
    ],
    isActive: true,
  };

  it("includes followups_overdue with leads.view", async () => {
    followUpCount.mockResolvedValue(2);
    const summary = await buildDashboardSummary(admin, {
      roles: ["super_admin"],
      environment: "test",
    });
    const w = summary.widgets.find((x) => x.key === "followups_overdue");
    expect(w).toBeTruthy();
    expect(w?.title).toBe("Overdue follow-ups");
    expect(w?.permission).toBe("leads.view");
    expect(w?.section).toBe("sales");
    expect(w?.status).toBe("ok");
    expect(w?.value).toBe(2);
  });

  it("marks followups_overdue forbidden without leads.view", async () => {
    const summary = await buildDashboardSummary(
      { permissions: ["dashboard.view"], isActive: true },
      { roles: [], environment: "test" },
    );
    const w = summary.widgets.find((x) => x.key === "followups_overdue");
    expect(w?.status).toBe("forbidden");
    expect(w?.value).toBeNull();
  });
});
