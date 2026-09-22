import { describe, expect, it } from "vitest";
import {
  LEAD_STATUSES,
  OPEN_LEAD_STATUSES,
  PIPELINE_COLUMNS,
  isLeadStatus,
  isOpenLeadStatus,
  statusLabel,
} from "@/lib/leads/constants";

describe("lead statuses", () => {
  it("has unique statuses", () => {
    expect(new Set(LEAD_STATUSES).size).toBe(LEAD_STATUSES.length);
  });

  it("open statuses exclude won/lost", () => {
    expect(OPEN_LEAD_STATUSES).not.toContain("won");
    expect(OPEN_LEAD_STATUSES).not.toContain("lost");
    expect(isOpenLeadStatus("won")).toBe(false);
    expect(isOpenLeadStatus("new")).toBe(true);
  });

  it("isLeadStatus type guard", () => {
    expect(isLeadStatus("quotation")).toBe(true);
    expect(isLeadStatus("nope")).toBe(false);
  });

  it("pipeline columns are open statuses", () => {
    for (const s of PIPELINE_COLUMNS) {
      expect(OPEN_LEAD_STATUSES).toContain(s);
    }
  });

  it("statusLabel humanizes snake_case", () => {
    expect(statusLabel("requirement_collected")).toBe("Requirement Collected");
    expect(statusLabel("new")).toBe("New");
  });
});
