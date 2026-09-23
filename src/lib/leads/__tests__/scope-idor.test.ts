import { beforeEach, describe, expect, it, vi } from "vitest";

const leadFindMany = vi.fn();
const leadCount = vi.fn();
const leadFindFirst = vi.fn();
const leadUpdate = vi.fn();
const followUpFindMany = vi.fn();
const followUpFindFirst = vi.fn();
const followUpUpdate = vi.fn();

vi.mock("@/lib/prisma", () => ({
  prisma: {
    lead: {
      findMany: (...a: unknown[]) => leadFindMany(...a),
      count: (...a: unknown[]) => leadCount(...a),
      findFirst: (...a: unknown[]) => leadFindFirst(...a),
      update: (...a: unknown[]) => leadUpdate(...a),
    },
    followUp: {
      findMany: (...a: unknown[]) => followUpFindMany(...a),
      findFirst: (...a: unknown[]) => followUpFindFirst(...a),
      update: (...a: unknown[]) => followUpUpdate(...a),
    },
  },
}));

const auditRecord = vi.fn();
vi.mock("@/lib/audit/service", () => ({
  recordAudit: (...a: unknown[]) => auditRecord(...a),
}));

const notifyFn = vi.fn();
vi.mock("@/lib/notifications/service", () => ({
  notify: (...a: unknown[]) => notifyFn(...a),
}));

import { getLead, listFollowUps, listLeads, updateFollowUp, updateLead } from "@/lib/leads/service";
import { NotFoundError } from "@/lib/errors";
import { listLeadsQuerySchema } from "@/lib/leads/schemas";
import { ROLE_SEEDS } from "../../../../prisma/role-seeds";

function scopeFor(roleName: string, id: string) {
  const role = ROLE_SEEDS.find((r) => r.name === roleName);
  if (!role) throw new Error(`missing role ${roleName}`);
  return { id, permissions: role.permissions, isActive: true };
}

const query = listLeadsQuerySchema.parse({});

beforeEach(() => {
  vi.clearAllMocks();
  leadCount.mockResolvedValue(0);
  leadFindMany.mockResolvedValue([]);
  leadFindFirst.mockResolvedValue(null);
  followUpFindMany.mockResolvedValue([]);
  followUpFindFirst.mockResolvedValue(null);
});

describe("listLeads scoping", () => {
  it("does not wrap where when actor has leads.view.all", async () => {
    await listLeads(query, scopeFor("sales_manager", "manager-1"));
    const args = leadFindMany.mock.calls[0]?.[0] as { where: object };
    expect(args.where).not.toHaveProperty("AND");
    expect(args.where).toHaveProperty("deletedAt", null);
  });

  it("applies ownership AND filter for sales_staff", async () => {
    await listLeads(query, scopeFor("sales_staff", "staff-1"));
    const args = leadFindMany.mock.calls[0]?.[0] as {
      where: { AND: unknown[] };
    };
    expect(args.where.AND).toHaveLength(2);
    expect(args.where.AND[1]).toEqual({
      OR: [
        { assignedToId: "staff-1" },
        { ownerId: "staff-1" },
        { createdById: "staff-1" },
      ],
    });
  });

  it("returns unscoped results when scope omitted (internal)", async () => {
    await listLeads(query);
    const args = leadFindMany.mock.calls[0]?.[0] as { where: object };
    expect(args.where).not.toHaveProperty("AND");
  });
});

describe("getLead IDOR", () => {
  it("throws NotFound when scoped find returns no row", async () => {
    leadFindFirst.mockResolvedValue(null);
    await expect(getLead("lead-1", scopeFor("sales_staff", "staff-1"))).rejects.toThrow(
      NotFoundError,
    );
    const args = leadFindFirst.mock.calls[0]?.[0] as {
      where: { AND: unknown[] };
    };
    expect(args.where.AND[0]).toMatchObject({ id: "lead-1", deletedAt: null });
    expect(args.where.AND[1]).toMatchObject({
      OR: [
        { assignedToId: "staff-1" },
        { ownerId: "staff-1" },
        { createdById: "staff-1" },
      ],
    });
  });

  it("allows manager without ownership filter", async () => {
    leadFindFirst.mockResolvedValue({ id: "lead-1" });
    const lead = await getLead("lead-1", scopeFor("sales_manager", "manager-1"));
    expect(lead.id).toBe("lead-1");
    const args = leadFindFirst.mock.calls[0]?.[0] as { where: object };
    expect(args.where).not.toHaveProperty("AND");
  });
});

describe("updateLead IDOR", () => {
  it("blocks update when actor cannot access the lead", async () => {
    leadFindFirst.mockResolvedValue(null);
    await expect(
      updateLead("lead-1", { title: "Hacked" }, scopeFor("sales_staff", "staff-1")),
    ).rejects.toThrow(NotFoundError);
    expect(leadUpdate).not.toHaveBeenCalled();
  });

  it("allows update when actor has view.all", async () => {
    leadFindFirst.mockResolvedValue({ id: "lead-1", title: "Old" });
    leadUpdate.mockResolvedValue({ id: "lead-1", title: "New" });
    const result = await updateLead(
      "lead-1",
      { title: "New" },
      scopeFor("sales_manager", "manager-1"),
    );
    expect(leadUpdate).toHaveBeenCalled();
    expect(result.id).toBe("lead-1");
  });
});

describe("listFollowUps scoping", () => {
  it("scopes sales_staff to assigned/created/owned-lead follow-ups", async () => {
    await listFollowUps({}, scopeFor("sales_staff", "staff-1"));
    const args = followUpFindMany.mock.calls[0]?.[0] as {
      where: { AND: unknown[] };
    };
    expect(args.where.AND[1]).toEqual({
      OR: [
        { assignedToId: "staff-1" },
        { createdById: "staff-1" },
        {
          lead: {
            OR: [
              { assignedToId: "staff-1" },
              { ownerId: "staff-1" },
              { createdById: "staff-1" },
            ],
          },
        },
      ],
    });
  });

  it("does not scope sales_manager", async () => {
    await listFollowUps({}, scopeFor("sales_manager", "mgr-1"));
    const args = followUpFindMany.mock.calls[0]?.[0] as { where: object };
    expect(args.where).not.toHaveProperty("AND");
  });
});

describe("updateFollowUp IDOR", () => {
  it("blocks update when follow-up is not assigned/created and lead not accessible", async () => {
    followUpFindFirst.mockResolvedValue({
      id: "fu-1",
      assignedToId: "other",
      createdById: "other",
      leadId: "lead-x",
    });
    leadFindFirst.mockResolvedValue(null);
    await expect(
      updateFollowUp("fu-1", { title: "Hijack" }, scopeFor("sales_staff", "staff-1")),
    ).rejects.toThrow(NotFoundError);
    expect(followUpUpdate).not.toHaveBeenCalled();
  });

  it("allows update when follow-up assigned to actor", async () => {
    followUpFindFirst.mockResolvedValue({
      id: "fu-1",
      assignedToId: "staff-1",
      createdById: "other",
      leadId: null,
    });
    followUpUpdate.mockResolvedValue({ id: "fu-1", title: "Mine" });
    const result = await updateFollowUp(
      "fu-1",
      { title: "Mine" },
      scopeFor("sales_staff", "staff-1"),
    );
    expect(followUpUpdate).toHaveBeenCalled();
    expect(result.id).toBe("fu-1");
  });

  it("allows update when actor has view.all", async () => {
    followUpFindFirst.mockResolvedValue({
      id: "fu-1",
      assignedToId: "other",
      createdById: "other",
      leadId: null,
    });
    followUpUpdate.mockResolvedValue({ id: "fu-1", title: "Any" });
    const result = await updateFollowUp(
      "fu-1",
      { title: "Any" },
      scopeFor("sales_manager", "mgr-1"),
    );
    expect(followUpUpdate).toHaveBeenCalled();
    expect(result.id).toBe("fu-1");
  });
});
