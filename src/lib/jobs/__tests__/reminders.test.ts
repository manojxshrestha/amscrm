import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const followUpFindMany = vi.fn();
const quoteFindMany = vi.fn();
const notificationFindFirst = vi.fn();

vi.mock("@/lib/prisma", () => ({
  prisma: {
    followUp: {
      findMany: (...a: unknown[]) => followUpFindMany(...a),
    },
    quote: {
      findMany: (...a: unknown[]) => quoteFindMany(...a),
    },
    notification: {
      findFirst: (...a: unknown[]) => notificationFindFirst(...a),
    },
  },
}));

const notifyFn = vi.fn();
vi.mock("@/lib/notifications/service", () => ({
  notify: (...a: unknown[]) => notifyFn(...a),
}));

vi.mock("@/lib/logger", () => ({
  logger: {
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
    debug: vi.fn(),
  },
}));

vi.mock("@/lib/env", () => ({
  env: {
    NODE_ENV: "test",
    CRON_SECRET: "test-cron-secret-0123456789",
  },
}));

import { runReminderJobs } from "@/lib/jobs/reminders";
import { POST } from "@/app/api/jobs/reminders/route";

const NOW = new Date("2026-09-23T10:00:00.000Z");

beforeEach(() => {
  vi.clearAllMocks();
  followUpFindMany.mockResolvedValue([]);
  quoteFindMany.mockResolvedValue([]);
  notificationFindFirst.mockResolvedValue(null);
  notifyFn.mockResolvedValue(undefined);
});

describe("runReminderJobs", () => {
  it("emits due, overdue, and expiring notifications", async () => {
    followUpFindMany
      .mockResolvedValueOnce([
        {
          id: "fu-due",
          title: "Call back",
          dueDate: NOW,
          assignedToId: "u1",
          leadId: "lead-1",
          lead: { id: "lead-1", title: "Box enquiry" },
        },
      ])
      .mockResolvedValueOnce([
        {
          id: "fu-late",
          title: "Chase quote",
          dueDate: new Date("2026-09-20T10:00:00.000Z"),
          assignedToId: "u1",
          leadId: "lead-1",
          lead: { id: "lead-1", title: "Box enquiry" },
        },
      ]);
    quoteFindMany.mockResolvedValueOnce([
      {
        id: "q1",
        quoteNumber: "Q-001",
        validUntil: new Date("2026-09-24T10:00:00.000Z"),
        assignedToId: "u1",
      },
    ]);

    const result = await runReminderJobs(NOW);

    expect(result.dueFollowUps).toBe(1);
    expect(result.overdueFollowUps).toBe(1);
    expect(result.expiringQuotes).toBe(1);
    expect(result.skipped).toBe(0);

    expect(notifyFn).toHaveBeenCalledTimes(3);
    expect(notifyFn).toHaveBeenCalledWith(
      expect.objectContaining({ type: "lead.follow_up_due", entityId: "fu-due" }),
    );
    expect(notifyFn).toHaveBeenCalledWith(
      expect.objectContaining({
        type: "lead.follow_up_overdue",
        entityId: "fu-late",
      }),
    );
    expect(notifyFn).toHaveBeenCalledWith(
      expect.objectContaining({ type: "quote.expiring", entityId: "q1" }),
    );
  });

  it("is idempotent when notifications already exist", async () => {
    followUpFindMany
      .mockResolvedValueOnce([
        {
          id: "fu-due",
          title: "Call",
          dueDate: NOW,
          assignedToId: "u1",
          leadId: null,
          lead: null,
        },
      ])
      .mockResolvedValueOnce([]);
    quoteFindMany.mockResolvedValueOnce([]);
    notificationFindFirst.mockResolvedValue({ id: "n-existing" });

    const result = await runReminderJobs(NOW);

    expect(result.dueFollowUps).toBe(0);
    expect(result.skipped).toBe(1);
    expect(notifyFn).not.toHaveBeenCalled();
  });

  it("skips follow-ups without an assignee", async () => {
    followUpFindMany
      .mockResolvedValueOnce([
        {
          id: "fu",
          title: "Unassigned",
          dueDate: NOW,
          assignedToId: null,
          leadId: null,
          lead: null,
        },
      ])
      .mockResolvedValueOnce([]);
    quoteFindMany.mockResolvedValueOnce([]);

    const result = await runReminderJobs(NOW);

    expect(result.dueFollowUps).toBe(0);
    expect(notifyFn).not.toHaveBeenCalled();
  });

  it("returns empty result when nothing is due", async () => {
    const result = await runReminderJobs(NOW);
    expect(result).toMatchObject({
      dueFollowUps: 0,
      overdueFollowUps: 0,
      expiringQuotes: 0,
      skipped: 0,
      ranAt: NOW.toISOString(),
    });
    expect(notifyFn).not.toHaveBeenCalled();
  });
});

describe("POST /api/jobs/reminders", () => {
  function makeReq(auth?: string) {
    return new NextRequest("http://localhost/api/jobs/reminders", {
      method: "POST",
      ...(auth ? { headers: { authorization: auth } } : {}),
    });
  }

  it("rejects missing bearer token with 401", async () => {
    const res = await POST(makeReq(), {});
    const body = await res.json();
    expect(res.status).toBe(401);
    expect(body.error.code).toBe("UNAUTHORIZED");
  });

  it("rejects wrong secret with 401", async () => {
    const res = await POST(makeReq("Bearer wrong-secret-value-x"), {});
    const body = await res.json();
    expect(res.status).toBe(401);
    expect(body.error.code).toBe("UNAUTHORIZED");
  });

  it("runs jobs with valid secret", async () => {
    const res = await POST(makeReq("Bearer test-cron-secret-0123456789"), {});
    const body = await res.json();
    expect(res.status).toBe(200);
    expect(body.success).toBe(true);
    expect(body.data).toHaveProperty("dueFollowUps", 0);
    expect(body.data).toHaveProperty("ranAt");
  });
});
