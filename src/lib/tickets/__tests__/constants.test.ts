import { describe, expect, it } from "vitest";
import {
  TICKET_PRIORITIES,
  TICKET_SOURCES,
  TICKET_STATUSES,
  TICKET_STATUS_TRANSITIONS,
  canTransitionTicket,
  isTicketPriority,
  isTicketSource,
  isTicketStatus,
} from "@/lib/tickets/constants";

describe("ticket constants", () => {
  it("defines the five AGENTS.md statuses", () => {
    expect([...TICKET_STATUSES].sort()).toEqual(
      ["closed", "in_progress", "open", "resolved", "waiting"].sort(),
    );
  });

  it("defines priorities and sources", () => {
    expect(TICKET_PRIORITIES).toEqual(["low", "medium", "high", "urgent"]);
    expect(TICKET_SOURCES).toEqual(["internal", "customer"]);
  });

  it("type guards accept valid values", () => {
    expect(isTicketStatus("waiting")).toBe(true);
    expect(isTicketStatus("archived")).toBe(false);
    expect(isTicketPriority("urgent")).toBe(true);
    expect(isTicketSource("customer")).toBe(true);
    expect(isTicketSource("phone")).toBe(false);
  });

  it("every status has transitions", () => {
    for (const status of TICKET_STATUSES) {
      expect(TICKET_STATUS_TRANSITIONS[status].length).toBeGreaterThan(0);
    }
  });

  it("closed can reopen but not jump to waiting directly", () => {
    expect(canTransitionTicket("closed", "open")).toBe(true);
    expect(canTransitionTicket("closed", "waiting")).toBe(false);
    expect(canTransitionTicket("open", "in_progress")).toBe(true);
    expect(canTransitionTicket("resolved", "closed")).toBe(true);
    expect(canTransitionTicket("resolved", "in_progress")).toBe(true);
    expect(canTransitionTicket("waiting", "resolved")).toBe(true);
  });

  it("transitions never include self", () => {
    for (const status of TICKET_STATUSES) {
      expect(canTransitionTicket(status, status)).toBe(false);
    }
  });
});
