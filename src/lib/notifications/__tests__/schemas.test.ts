import { describe, expect, it } from "vitest";
import { listNotificationsQuery, markAllReadSchema } from "@/lib/notifications/schemas";

describe("listNotificationsQuery", () => {
  it("applies defaults", () => {
    const parsed = listNotificationsQuery.parse({});
    expect(parsed.filter).toBe("all");
    expect(parsed.page).toBe(1);
    expect(parsed.pageSize).toBe(20);
  });

  it("coerces page and pageSize from strings", () => {
    const parsed = listNotificationsQuery.parse({ page: "3", pageSize: "50" });
    expect(parsed.page).toBe(3);
    expect(parsed.pageSize).toBe(50);
  });

  it("accepts unread filter only", () => {
    expect(listNotificationsQuery.safeParse({ filter: "unread" }).success).toBe(true);
    expect(listNotificationsQuery.safeParse({ filter: "bogus" }).success).toBe(false);
  });

  it("rejects page < 1 and pageSize > 100", () => {
    expect(listNotificationsQuery.safeParse({ page: "0" }).success).toBe(false);
    expect(listNotificationsQuery.safeParse({ pageSize: "101" }).success).toBe(false);
  });
});

describe("markAllReadSchema", () => {
  it("accepts empty body", () => {
    expect(markAllReadSchema.parse({})).toEqual({});
  });

  it("accepts optional type", () => {
    expect(markAllReadSchema.parse({ type: "leave.approved" })).toEqual({
      type: "leave.approved",
    });
  });
});
