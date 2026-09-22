import { describe, expect, it } from "vitest";
import {
  NOTIFICATION_TYPES,
  NOTIFICATION_TYPE_LABELS,
  isNotificationType,
} from "@/lib/notifications/constants";

describe("notification constants", () => {
  it("every type has a human label", () => {
    for (const type of NOTIFICATION_TYPES) {
      expect(NOTIFICATION_TYPE_LABELS[type]).toBeTruthy();
    }
  });

  it("type list has no duplicates", () => {
    expect(new Set(NOTIFICATION_TYPES).size).toBe(NOTIFICATION_TYPES.length);
  });

  it("isNotificationType narrows correctly", () => {
    expect(isNotificationType("lead.assigned")).toBe(true);
    expect(isNotificationType("system")).toBe(true);
    expect(isNotificationType("nope.unknown")).toBe(false);
  });

  it("covers the core event families from AGENTS.md", () => {
    const families = ["lead.", "quote.", "order.", "task.", "ticket.", "leave."];
    for (const f of families) {
      expect(NOTIFICATION_TYPES.some((t) => t.startsWith(f))).toBe(true);
    }
  });
});
