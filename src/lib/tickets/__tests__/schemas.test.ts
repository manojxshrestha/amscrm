import { describe, expect, it } from "vitest";
import {
  addTicketComment,
  changeTicketStatus,
  createTicket,
  listTicketsQuery,
  updateTicket,
} from "@/lib/tickets/schemas";

describe("ticket schemas", () => {
  it("createTicket applies defaults", () => {
    const parsed = createTicket.parse({ subject: "Print defect on order" });
    expect(parsed.priority).toBe("medium");
    expect(parsed.source).toBe("internal");
    expect(parsed.description).toBeUndefined();
  });

  it("createTicket rejects empty subject", () => {
    expect(createTicket.safeParse({ subject: "" }).success).toBe(false);
    expect(createTicket.safeParse({}).success).toBe(false);
  });

  it("createTicket coerces empty optional strings to undefined", () => {
    const parsed = createTicket.parse({ subject: "S", description: "", customerId: "" });
    expect(parsed.description).toBeUndefined();
    expect(parsed.customerId).toBeUndefined();
  });

  it("createTicket rejects invalid priority/source", () => {
    expect(createTicket.safeParse({ subject: "S", priority: "p0" }).success).toBe(false);
    expect(createTicket.safeParse({ subject: "S", source: "email" }).success).toBe(false);
  });

  it("updateTicket allows partial fields", () => {
    const parsed = updateTicket.parse({ subject: "Updated" });
    expect(parsed.subject).toBe("Updated");
    expect(updateTicket.safeParse({ subject: "" }).success).toBe(false);
  });

  it("changeTicketStatus requires a known status", () => {
    expect(changeTicketStatus.parse({ status: "resolved" }).status).toBe("resolved");
    expect(changeTicketStatus.safeParse({ status: "done" }).success).toBe(false);
    expect(changeTicketStatus.parse({ status: "closed", resolution: "" }).resolution).toBeUndefined();
  });

  it("addTicketComment requires body and defaults isInternal to false", () => {
    expect(addTicketComment.safeParse({ body: "" }).success).toBe(false);
    const parsed = addTicketComment.parse({ body: "hello" });
    expect(parsed.isInternal).toBe(false);
    expect(addTicketComment.parse({ body: "note", isInternal: true }).isInternal).toBe(true);
  });

  it("listTicketsQuery applies pagination defaults", () => {
    const parsed = listTicketsQuery.parse({});
    expect(parsed.page).toBe(1);
    expect(parsed.pageSize).toBe(20);
    expect(parsed.sort).toBe("createdAt");
    expect(parsed.dir).toBe("desc");
  });

  it("listTicketsQuery coerces numeric query params", () => {
    const parsed = listTicketsQuery.parse({ page: "2", pageSize: "10", status: "open" });
    expect(parsed.page).toBe(2);
    expect(parsed.pageSize).toBe(10);
    expect(parsed.status).toBe("open");
  });

  it("listTicketsQuery rejects invalid values", () => {
    expect(listTicketsQuery.safeParse({ status: "archived" }).success).toBe(false);
    expect(listTicketsQuery.safeParse({ sort: "subject" }).success).toBe(false);
    expect(listTicketsQuery.safeParse({ page: "0" }).success).toBe(false);
    expect(listTicketsQuery.safeParse({ pageSize: "500" }).success).toBe(false);
  });
});
