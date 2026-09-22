import { describe, expect, it } from "vitest";
import { listAuditQuery } from "@/lib/audit/schemas";

describe("listAuditQuery", () => {
  it("applies defaults", () => {
    const parsed = listAuditQuery.parse({});
    expect(parsed.page).toBe(1);
    expect(parsed.pageSize).toBe(25);
    expect(parsed.action).toBeUndefined();
  });

  it("coerces numeric params", () => {
    const parsed = listAuditQuery.parse({ page: "3", pageSize: "50" });
    expect(parsed.page).toBe(3);
    expect(parsed.pageSize).toBe(50);
  });

  it("rejects out-of-range values", () => {
    expect(listAuditQuery.safeParse({ page: "0" }).success).toBe(false);
    expect(listAuditQuery.safeParse({ pageSize: "101" }).success).toBe(false);
  });

  it("accepts filters", () => {
    const parsed = listAuditQuery.parse({
      action: "login.failure",
      entityType: "lead",
      entityId: "abc",
      userId: "u1",
      q: "admin",
    });
    expect(parsed.action).toBe("login.failure");
    expect(parsed.entityType).toBe("lead");
    expect(parsed.q).toBe("admin");
  });
});
