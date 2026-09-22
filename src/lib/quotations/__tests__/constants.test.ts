import { describe, expect, it } from "vitest";
import {
  FINAL_QUOTE_STATUSES,
  OPEN_QUOTE_STATUSES,
  QUOTE_STATUSES,
  QUOTE_STATUS_LABELS,
  QUOTE_STATUS_TRANSITIONS,
  canTransitionQuoteStatus,
  formatQuoteNumber,
  isFinalQuoteStatus,
  isOpenQuoteStatus,
  isQuoteStatus,
} from "@/lib/quotations/constants";

describe("quote statuses", () => {
  it("defines the full lifecycle", () => {
    expect(QUOTE_STATUSES).toEqual([
      "draft",
      "sent",
      "viewed",
      "negotiation",
      "accepted",
      "rejected",
      "expired",
      "cancelled",
    ]);
  });

  it("has a label for every status", () => {
    for (const s of QUOTE_STATUSES) {
      expect(QUOTE_STATUS_LABELS[s]).toBeTruthy();
    }
  });

  it("classifies open vs final statuses", () => {
    expect(OPEN_QUOTE_STATUSES).toEqual(["draft", "sent", "viewed", "negotiation"]);
    expect(FINAL_QUOTE_STATUSES).toEqual(["accepted", "rejected", "expired", "cancelled"]);
    expect(isOpenQuoteStatus("draft")).toBe(true);
    expect(isOpenQuoteStatus("accepted")).toBe(false);
    expect(isFinalQuoteStatus("rejected")).toBe(true);
    expect(isFinalQuoteStatus("sent")).toBe(false);
  });

  it("validates status strings", () => {
    expect(isQuoteStatus("draft")).toBe(true);
    expect(isQuoteStatus("nope")).toBe(false);
  });
});

describe("quote status transitions", () => {
  it("allows draft → sent → accepted", () => {
    expect(canTransitionQuoteStatus("draft", "sent")).toBe(true);
    expect(canTransitionQuoteStatus("sent", "accepted")).toBe(true);
    expect(canTransitionQuoteStatus("sent", "viewed")).toBe(true);
    expect(canTransitionQuoteStatus("viewed", "negotiation")).toBe(true);
    expect(canTransitionQuoteStatus("negotiation", "accepted")).toBe(true);
  });

  it("blocks terminal states from further transitions", () => {
    for (const final of FINAL_QUOTE_STATUSES) {
      expect(QUOTE_STATUS_TRANSITIONS[final]).toEqual([]);
      expect(canTransitionQuoteStatus(final, "draft")).toBe(false);
      expect(canTransitionQuoteStatus(final, "sent")).toBe(false);
    }
  });

  it("blocks invalid jumps", () => {
    expect(canTransitionQuoteStatus("draft", "accepted")).toBe(false);
    expect(canTransitionQuoteStatus("draft", "viewed")).toBe(false);
    expect(canTransitionQuoteStatus("nope", "sent")).toBe(false);
  });
});

describe("formatQuoteNumber", () => {
  it("zero-pads sequence with year prefix", () => {
    expect(formatQuoteNumber(1, 2026)).toBe("Q-2026-00001");
    expect(formatQuoteNumber(42, 2026)).toBe("Q-2026-00042");
    expect(formatQuoteNumber(12345, 2026)).toBe("Q-2026-12345");
  });
});
