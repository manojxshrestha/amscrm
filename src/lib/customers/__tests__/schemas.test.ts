import { describe, expect, it } from "vitest";
import {
  assignCustomerSchema,
  changeCustomerStatusSchema,
  createContactSchema,
  createCustomerActivitySchema,
  createCustomerSchema,
  listCustomersQuerySchema,
  updateCustomerSchema,
} from "@/lib/customers/schemas";

describe("createCustomerSchema", () => {
  it("accepts a minimal company", () => {
    const result = createCustomerSchema.safeParse({ name: "Acme Foods Ltd" });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.type).toBe("company");
      expect(result.data.status).toBe("active");
    }
  });

  it("rejects short names", () => {
    expect(createCustomerSchema.safeParse({ name: "A" }).success).toBe(false);
  });

  it("rejects invalid email", () => {
    const result = createCustomerSchema.safeParse({
      name: "Acme",
      email: "not-an-email",
    });
    expect(result.success).toBe(false);
  });

  it("accepts empty string email as null-ish", () => {
    const result = createCustomerSchema.safeParse({ name: "Acme", email: "" });
    expect(result.success).toBe(true);
  });

  it("accepts partial billing address", () => {
    const result = createCustomerSchema.safeParse({
      name: "Acme",
      billing: { city: "Nicosia", country: "Cyprus" },
    });
    expect(result.success).toBe(true);
  });
});

describe("updateCustomerSchema", () => {
  it("allows partial updates and archived flag", () => {
    const result = updateCustomerSchema.safeParse({ notes: "hello", archived: true });
    expect(result.success).toBe(true);
  });

  it("rejects invalid status on update", () => {
    expect(updateCustomerSchema.safeParse({ status: "wonky" }).success).toBe(false);
  });
});

describe("changeCustomerStatusSchema", () => {
  it("accepts known status", () => {
    expect(changeCustomerStatusSchema.safeParse({ status: "prospect" }).success).toBe(true);
  });

  it("rejects unknown status", () => {
    expect(changeCustomerStatusSchema.safeParse({ status: "zombie" }).success).toBe(false);
  });
});

describe("assignCustomerSchema", () => {
  it("accepts null to unassign", () => {
    expect(assignCustomerSchema.safeParse({ assignedToId: null }).success).toBe(true);
  });

  it("rejects empty assignee", () => {
    expect(assignCustomerSchema.safeParse({ assignedToId: "" }).success).toBe(false);
  });
});

describe("createCustomerActivitySchema", () => {
  it("defaults type to note", () => {
    const result = createCustomerActivitySchema.safeParse({ title: "Called back" });
    expect(result.success).toBe(true);
    if (result.success) expect(result.data.type).toBe("note");
  });

  it("requires title", () => {
    expect(createCustomerActivitySchema.safeParse({ title: "" }).success).toBe(false);
  });
});

describe("listCustomersQuerySchema", () => {
  it("applies defaults", () => {
    const result = listCustomersQuerySchema.safeParse({});
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.page).toBe(1);
      expect(result.data.limit).toBe(20);
      expect(result.data.sort).toBe("createdAt");
      expect(result.data.order).toBe("desc");
      expect(result.data.includeArchived).toBe(false);
    }
  });

  it("coerces query string numbers", () => {
    const result = listCustomersQuerySchema.safeParse({ page: "3", limit: "10" });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.page).toBe(3);
      expect(result.data.limit).toBe(10);
    }
  });

  it("rejects limit above 100", () => {
    expect(listCustomersQuerySchema.safeParse({ limit: "500" }).success).toBe(false);
  });

  it("rejects invalid sort field", () => {
    expect(listCustomersQuerySchema.safeParse({ sort: "password" }).success).toBe(false);
  });
});

describe("createContactSchema", () => {
  it("accepts minimal contact", () => {
    const result = createContactSchema.safeParse({ firstName: "Maria" });
    expect(result.success).toBe(true);
    if (result.success) expect(result.data.isPrimary).toBe(false);
  });

  it("rejects missing firstName", () => {
    expect(createContactSchema.safeParse({}).success).toBe(false);
  });

  it("rejects invalid contact email", () => {
    expect(
      createContactSchema.safeParse({ firstName: "Maria", email: "nope" }).success,
    ).toBe(false);
  });
});
