import { beforeEach, describe, expect, it, vi } from "vitest";

const ticketFindMany = vi.fn();
const ticketCount = vi.fn();
const ticketFindFirst = vi.fn();
const ticketUpdate = vi.fn();

vi.mock("@/lib/prisma", () => ({
  prisma: {
    ticket: {
      findMany: (...a: unknown[]) => ticketFindMany(...a),
      count: (...a: unknown[]) => ticketCount(...a),
      findFirst: (...a: unknown[]) => ticketFindFirst(...a),
      update: (...a: unknown[]) => ticketUpdate(...a),
    },
  },
}));

const notifyFn = vi.fn();
vi.mock("@/lib/notifications/service", () => ({
  notify: (...a: unknown[]) => notifyFn(...a),
}));

import { deleteTicket, listTickets, updateTicket } from "@/lib/tickets/service";
import { NotFoundError } from "@/lib/errors";
import { listTicketsQuery } from "@/lib/tickets/schemas";
import { ROLE_SEEDS } from "../../../../prisma/role-seeds";

function scopeFor(roleName: string, id: string) {
  const role = ROLE_SEEDS.find((r) => r.name === roleName);
  if (!role) throw new Error(`missing role ${roleName}`);
  return { id, permissions: role.permissions, isActive: true };
}

const query = listTicketsQuery.parse({});

beforeEach(() => {
  vi.clearAllMocks();
  ticketCount.mockResolvedValue(0);
  ticketFindMany.mockResolvedValue([]);
  ticketFindFirst.mockResolvedValue(null);
});

describe("listTickets scoping", () => {
  it("scopes sales_staff to assigned/created", async () => {
    await listTickets(query, scopeFor("sales_staff", "staff-1"));
    const args = ticketFindMany.mock.calls[0]?.[0] as {
      where: { AND: unknown[] };
    };
    expect(args.where.AND[1]).toEqual({
      OR: [{ assignedToId: "staff-1" }, { createdById: "staff-1" }],
    });
  });

  it("does not scope operations or read_only", async () => {
    await listTickets(query, scopeFor("operations", "ops-1"));
    expect((ticketFindMany.mock.calls[0]?.[0] as { where: object }).where).not.toHaveProperty(
      "AND",
    );
    await listTickets(query, scopeFor("read_only", "ro-1"));
    expect((ticketFindMany.mock.calls[1]?.[0] as { where: object }).where).not.toHaveProperty(
      "AND",
    );
  });
});

describe("ticket mutations IDOR", () => {
  it("updateTicket blocked out of scope", async () => {
    ticketFindFirst.mockResolvedValue(null);
    await expect(
      updateTicket("tk-1", { subject: "Hijack" }, scopeFor("sales_staff", "staff-1")),
    ).rejects.toThrow(NotFoundError);
    expect(ticketUpdate).not.toHaveBeenCalled();
  });

  it("deleteTicket blocked out of scope", async () => {
    ticketFindFirst.mockResolvedValue(null);
    await expect(deleteTicket("tk-1", scopeFor("sales_staff", "staff-1"))).rejects.toThrow(
      NotFoundError,
    );
    expect(ticketUpdate).not.toHaveBeenCalled();
  });
});
