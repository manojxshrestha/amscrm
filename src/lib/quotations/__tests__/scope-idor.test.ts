import { beforeEach, describe, expect, it, vi } from "vitest";

const quoteFindMany = vi.fn();
const quoteCount = vi.fn();
const quoteFindFirst = vi.fn();
const quoteUpdate = vi.fn();
const quoteItemDeleteMany = vi.fn();

vi.mock("@/lib/prisma", () => ({
  prisma: {
    quote: {
      findMany: (...a: unknown[]) => quoteFindMany(...a),
      count: (...a: unknown[]) => quoteCount(...a),
      findFirst: (...a: unknown[]) => quoteFindFirst(...a),
      update: (...a: unknown[]) => quoteUpdate(...a),
    },
    quoteItem: {
      deleteMany: (...a: unknown[]) => quoteItemDeleteMany(...a),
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

import { getQuote, listQuotes, updateQuote } from "@/lib/quotations/service";
import { NotFoundError } from "@/lib/errors";
import { listQuotesQuerySchema } from "@/lib/quotations/schemas";
import { ROLE_SEEDS } from "../../../../prisma/role-seeds";

function scopeFor(roleName: string, id: string) {
  const role = ROLE_SEEDS.find((r) => r.name === roleName);
  if (!role) throw new Error(`missing role ${roleName}`);
  return { id, permissions: role.permissions, isActive: true };
}

const query = listQuotesQuerySchema.parse({});

beforeEach(() => {
  vi.clearAllMocks();
  quoteCount.mockResolvedValue(0);
  quoteFindMany.mockResolvedValue([]);
  quoteFindFirst.mockResolvedValue(null);
});

describe("listQuotes scoping", () => {
  it("scopes sales_staff", async () => {
    await listQuotes(query, scopeFor("sales_staff", "staff-1"));
    const args = quoteFindMany.mock.calls[0]?.[0] as { where: { AND: unknown[] } };
    expect(args.where.AND[1]).toEqual({
      OR: [{ assignedToId: "staff-1" }, { createdById: "staff-1" }],
    });
  });

  it("does not scope sales_manager", async () => {
    await listQuotes(query, scopeFor("sales_manager", "mgr-1"));
    const args = quoteFindMany.mock.calls[0]?.[0] as { where: object };
    expect(args.where).not.toHaveProperty("AND");
  });
});

describe("quote IDOR", () => {
  it("getQuote throws NotFound when out of scope", async () => {
    quoteFindFirst.mockResolvedValue(null);
    await expect(getQuote("q-1", scopeFor("sales_staff", "staff-1"))).rejects.toThrow(
      NotFoundError,
    );
  });

  it("updateQuote blocked when out of scope", async () => {
    quoteFindFirst.mockResolvedValue(null);
    await expect(
      updateQuote("q-1", { notes: "x" }, scopeFor("sales_staff", "staff-1")),
    ).rejects.toThrow(NotFoundError);
    expect(quoteUpdate).not.toHaveBeenCalled();
    expect(quoteItemDeleteMany).not.toHaveBeenCalled();
  });
});
