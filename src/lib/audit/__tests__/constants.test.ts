import { describe, expect, it } from "vitest";
import {
  AUDIT_ACTIONS,
  AUDIT_ACTION_LABELS,
  isAuditAction,
} from "@/lib/audit/constants";

describe("audit constants", () => {
  it("every action has a human label", () => {
    for (const action of AUDIT_ACTIONS) {
      expect(AUDIT_ACTION_LABELS[action]).toBeTruthy();
    }
  });

  it("action list has no duplicates", () => {
    expect(new Set(AUDIT_ACTIONS).size).toBe(AUDIT_ACTIONS.length);
  });

  it("isAuditAction narrows correctly", () => {
    expect(isAuditAction("login.success")).toBe(true);
    expect(isAuditAction("lead.status_change")).toBe(true);
    expect(isAuditAction("nope.nope")).toBe(false);
  });

  it("covers required sensitive events from AGENTS.md", () => {
    const required = [
      "login.success",
      "login.failure",
      "lead.status_change",
      "quote.status_change",
      "order.status_change",
      "attendance.corrected",
      "leave.approved",
      "leave.rejected",
      "permission.changed",
      "user.created",
      "user.deactivated",
      "role.created",
      "webhook.rejected",
    ];
    for (const a of required) {
      expect(AUDIT_ACTIONS).toContain(a);
    }
  });
});
