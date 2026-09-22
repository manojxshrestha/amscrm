import { describe, expect, it } from "vitest";
import {
  assignLeadSchema,
  changeStatusSchema,
  createFollowUpSchema,
  createLeadSchema,
  listLeadsQuerySchema,
} from "@/lib/leads/schemas";

describe("createLeadSchema", () => {
  it("accepts minimal lead", () => {
    const result = createLeadSchema.safeParse({ title: "Box enquiry" });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.status).toBe("new");
      expect(result.data.priority).toBe("medium");
    }
  });

  it("rejects short title", () => {
    expect(createLeadSchema.safeParse({ title: "x" }).success).toBe(false);
  });

  it("rejects invalid email", () => {
    const result = createLeadSchema.safeParse({
      title: "Valid title",
      email: "not-an-email",
    });
    expect(result.success).toBe(false);
  });

  it("accepts valid email", () => {
    const result = createLeadSchema.safeParse({
      title: "Valid title",
      email: "buyer@company.com",
    });
    expect(result.success).toBe(true);
  });
});

describe("changeStatusSchema", () => {
  it("accepts known status", () => {
    expect(changeStatusSchema.safeParse({ status: "qualified" }).success).toBe(true);
  });

  it("rejects unknown status", () => {
    expect(changeStatusSchema.safeParse({ status: "banana" }).success).toBe(false);
  });
});

describe("listLeadsQuerySchema", () => {
  it("applies defaults", () => {
    const result = listLeadsQuerySchema.safeParse({});
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.page).toBe(1);
      expect(result.data.limit).toBe(20);
      expect(result.data.sort).toBe("createdAt");
      expect(result.data.order).toBe("desc");
    }
  });

  it("coerces numeric strings", () => {
    const result = listLeadsQuerySchema.safeParse({ page: "3", limit: "10" });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.page).toBe(3);
      expect(result.data.limit).toBe(10);
    }
  });

  it("caps limit at 100", () => {
    expect(listLeadsQuerySchema.safeParse({ limit: "500" }).success).toBe(false);
  });
});

describe("createFollowUpSchema", () => {
  it("requires dueDate", () => {
    expect(
      createFollowUpSchema.safeParse({ title: "Call back", dueDate: "2026-10-01T10:00:00.000Z" })
        .success,
    ).toBe(true);
    expect(createFollowUpSchema.safeParse({ title: "Call back" }).success).toBe(false);
  });

  it("validates HH:mm time", () => {
    expect(
      createFollowUpSchema.safeParse({
        title: "Call",
        dueDate: "2026-10-01T10:00:00.000Z",
        dueTime: "09:30",
      }).success,
    ).toBe(true);
    expect(
      createFollowUpSchema.safeParse({
        title: "Call",
        dueDate: "2026-10-01T10:00:00.000Z",
        dueTime: "9am",
      }).success,
    ).toBe(false);
  });
});

describe("assignLeadSchema", () => {
  it("allows null to unassign", () => {
    expect(assignLeadSchema.safeParse({ assignedToId: null }).success).toBe(true);
  });

  it("requires id string when set", () => {
    expect(assignLeadSchema.safeParse({ assignedToId: "" }).success).toBe(false);
  });
});
