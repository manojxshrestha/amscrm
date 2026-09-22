import { describe, expect, it } from "vitest";
import {
  FINAL_ORDER_STATUSES,
  OPEN_ORDER_STATUSES,
  ORDER_STATUSES,
  ORDER_STATUS_LABELS,
  ORDER_STATUS_TRANSITIONS,
  canTransitionOrderStatus,
  formatOrderNumber,
  isFinalOrderStatus,
  isOpenOrderStatus,
  isOrderStatus,
} from "@/lib/orders/constants";

describe("order statuses", () => {
  it("defines the full lifecycle", () => {
    expect(ORDER_STATUSES).toEqual([
      "new",
      "confirmed",
      "processing",
      "production",
      "ready",
      "delivered",
      "completed",
      "cancelled",
      "on_hold",
    ]);
  });

  it("has a label for every status", () => {
    for (const s of ORDER_STATUSES) {
      expect(ORDER_STATUS_LABELS[s]).toBeTruthy();
    }
  });

  it("classifies open vs final", () => {
    expect(OPEN_ORDER_STATUSES).not.toContain("completed");
    expect(OPEN_ORDER_STATUSES).not.toContain("cancelled");
    expect(FINAL_ORDER_STATUSES).toEqual(["completed", "cancelled"]);
    expect(isOpenOrderStatus("production")).toBe(true);
    expect(isFinalOrderStatus("completed")).toBe(true);
    expect(isFinalOrderStatus("ready")).toBe(false);
  });

  it("validates status strings", () => {
    expect(isOrderStatus("new")).toBe(true);
    expect(isOrderStatus("bogus")).toBe(false);
  });
});

describe("order status transitions", () => {
  it("allows happy path new → completed", () => {
    expect(canTransitionOrderStatus("new", "confirmed")).toBe(true);
    expect(canTransitionOrderStatus("confirmed", "processing")).toBe(true);
    expect(canTransitionOrderStatus("processing", "production")).toBe(true);
    expect(canTransitionOrderStatus("production", "ready")).toBe(true);
    expect(canTransitionOrderStatus("ready", "delivered")).toBe(true);
    expect(canTransitionOrderStatus("delivered", "completed")).toBe(true);
  });

  it("supports on_hold and cancel from active states", () => {
    expect(canTransitionOrderStatus("new", "on_hold")).toBe(true);
    expect(canTransitionOrderStatus("production", "cancelled")).toBe(true);
    expect(canTransitionOrderStatus("on_hold", "production")).toBe(true);
    expect(canTransitionOrderStatus("on_hold", "cancelled")).toBe(true);
  });

  it("blocks terminal and invalid jumps", () => {
    expect(ORDER_STATUS_TRANSITIONS.completed).toEqual([]);
    expect(ORDER_STATUS_TRANSITIONS.cancelled).toEqual([]);
    expect(canTransitionOrderStatus("completed", "new")).toBe(false);
    expect(canTransitionOrderStatus("new", "completed")).toBe(false);
    expect(canTransitionOrderStatus("new", "delivered")).toBe(false);
  });
});

describe("formatOrderNumber", () => {
  it("zero-pads sequence with year prefix", () => {
    expect(formatOrderNumber(1, 2026)).toBe("O-2026-00001");
    expect(formatOrderNumber(42, 2026)).toBe("O-2026-00042");
  });
});
