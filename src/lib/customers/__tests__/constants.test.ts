import { describe, expect, it } from "vitest";
import {
  CUSTOMER_ACTIVITY_TYPES,
  CUSTOMER_STATUSES,
  CUSTOMER_TYPES,
  isCustomerStatus,
  isCustomerType,
  statusLabel,
} from "@/lib/customers/constants";

describe("customer constants", () => {
  it("defines expected statuses", () => {
    expect([...CUSTOMER_STATUSES]).toEqual(["prospect", "active", "inactive"]);
  });

  it("defines expected types", () => {
    expect([...CUSTOMER_TYPES]).toEqual(["company", "individual"]);
  });

  it("includes note and status_change activity types", () => {
    expect(CUSTOMER_ACTIVITY_TYPES).toContain("note");
    expect(CUSTOMER_ACTIVITY_TYPES).toContain("status_change");
    expect(CUSTOMER_ACTIVITY_TYPES).toContain("created");
  });

  it("isCustomerStatus narrows correctly", () => {
    expect(isCustomerStatus("active")).toBe(true);
    expect(isCustomerStatus("won")).toBe(false);
  });

  it("isCustomerType narrows correctly", () => {
    expect(isCustomerType("company")).toBe(true);
    expect(isCustomerType("vendor")).toBe(false);
  });

  it("statusLabel humanizes snake_case", () => {
    expect(statusLabel("inactive")).toBe("Inactive");
    expect(statusLabel("status_change")).toBe("Status Change");
  });
});
