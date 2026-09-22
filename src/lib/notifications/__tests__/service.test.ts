import { beforeEach, describe, expect, it, vi } from "vitest";

const notificationFindFirst = vi.fn();
const notificationUpdate = vi.fn();
const notificationUpdateMany = vi.fn();

vi.mock("@/lib/prisma", () => ({
  prisma: {
    notification: {
      findFirst: (...args: unknown[]) => notificationFindFirst(...args),
      update: (...args: unknown[]) => notificationUpdate(...args),
      updateMany: (...args: unknown[]) => notificationUpdateMany(...args),
    },
  },
}));

import { markRead, markAllRead } from "@/lib/notifications/service";

beforeEach(() => {
  vi.clearAllMocks();
});

describe("markRead", () => {
  it("marks a notification read when owned by the user", async () => {
    notificationFindFirst.mockResolvedValueOnce({
      id: "n1",
      userId: "u1",
      readAt: null,
    });
    notificationUpdate.mockResolvedValueOnce({});

    await expect(markRead("u1", "n1")).resolves.toBe(true);

    expect(notificationFindFirst).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: "n1", userId: "u1" } }),
    );
    expect(notificationUpdate).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: "n1" } }),
    );
  });

  it("does not leak or touch another user's notification (IDOR)", async () => {
    notificationFindFirst.mockResolvedValueOnce(null);

    await expect(markRead("u1", "n_other")).resolves.toBe(false);
    expect(notificationUpdate).not.toHaveBeenCalled();
  });

  it("is idempotent when already read", async () => {
    notificationFindFirst.mockResolvedValueOnce({
      id: "n1",
      userId: "u1",
      readAt: new Date(),
    });

    await expect(markRead("u1", "n1")).resolves.toBe(true);
    expect(notificationUpdate).not.toHaveBeenCalled();
  });
});

describe("markAllRead", () => {
  it("only updates unread rows for that user", async () => {
    notificationUpdateMany.mockResolvedValueOnce({ count: 3 });

    await expect(markAllRead("u1")).resolves.toBe(3);
    expect(notificationUpdateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { userId: "u1", readAt: null },
      }),
    );
  });
});
