import { describe, expect, it } from "vitest";
import {
  TASK_PRIORITIES,
  TASK_STATUSES,
  TASK_STATUS_TRANSITIONS,
  canTransitionTask,
  isTaskPriority,
  isTaskStatus,
} from "@/lib/tasks/constants";

describe("task constants", () => {
  it("defines the five AGENTS.md statuses", () => {
    expect([...TASK_STATUSES].sort()).toEqual(
      ["blocked", "cancelled", "completed", "in_progress", "todo"].sort(),
    );
  });

  it("defines four priorities", () => {
    expect(TASK_PRIORITIES).toEqual(["low", "medium", "high", "urgent"]);
  });

  it("type guards accept valid values", () => {
    expect(isTaskStatus("todo")).toBe(true);
    expect(isTaskStatus("done")).toBe(false);
    expect(isTaskPriority("urgent")).toBe(true);
    expect(isTaskPriority("critical")).toBe(false);
  });

  it("every status has transitions", () => {
    for (const status of TASK_STATUSES) {
      expect(TASK_STATUS_TRANSITIONS[status].length).toBeGreaterThan(0);
    }
  });

  it("completed can return to todo (reopen) but not jump arbitrarily", () => {
    expect(canTransitionTask("completed", "todo")).toBe(true);
    expect(canTransitionTask("completed", "blocked")).toBe(false);
    expect(canTransitionTask("cancelled", "in_progress")).toBe(false);
    expect(canTransitionTask("todo", "in_progress")).toBe(true);
    expect(canTransitionTask("todo", "completed")).toBe(true);
    expect(canTransitionTask("in_progress", "completed")).toBe(true);
    expect(canTransitionTask("blocked", "in_progress")).toBe(true);
  });

  it("transitions never include self", () => {
    for (const status of TASK_STATUSES) {
      expect(canTransitionTask(status, status)).toBe(false);
    }
  });
});
