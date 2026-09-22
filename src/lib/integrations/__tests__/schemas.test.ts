import { describe, expect, it } from "vitest";
import { validateEnquiry, websiteEnquirySchema } from "@/lib/integrations/schemas";

const minimal = {
  name: "Maria Georgiou",
  message: "Need 5000 custom corrugated boxes",
  email: "maria@example.com",
};

describe("websiteEnquirySchema", () => {
  it("accepts a minimal valid enquiry", () => {
    const parsed = websiteEnquirySchema.parse(minimal);
    expect(parsed.name).toBe(minimal.name);
    expect(parsed.email).toBe(minimal.email);
    expect(parsed.message).toBe(minimal.message);
    expect(parsed.company).toBeUndefined();
    expect(parsed.quantity).toBeUndefined();
  });

  it("rejects missing name or message", () => {
    expect(websiteEnquirySchema.safeParse({ ...minimal, name: "" }).success).toBe(false);
    expect(websiteEnquirySchema.safeParse({ ...minimal, message: "" }).success).toBe(false);
  });

  it("rejects invalid email", () => {
    expect(websiteEnquirySchema.safeParse({ ...minimal, email: "not-an-email" }).success).toBe(false);
  });

  it("coerces empty optionals to undefined", () => {
    const parsed = websiteEnquirySchema.parse({
      ...minimal,
      company: "",
      phone: "",
      productCategory: "",
    });
    expect(parsed.company).toBeUndefined();
    expect(parsed.phone).toBeUndefined();
    expect(parsed.productCategory).toBeUndefined();
  });

  it("coerces numeric dimensions and quantity", () => {
    const parsed = websiteEnquirySchema.parse({
      ...minimal,
      quantity: "5000",
      lengthMm: "400",
      widthMm: "300",
      heightMm: "200",
    });
    expect(parsed.quantity).toBe(5000);
    expect(parsed.lengthMm).toBe(400);
    expect(parsed.widthMm).toBe(300);
    expect(parsed.heightMm).toBe(200);
  });

  it("rejects non-positive dimensions", () => {
    expect(
      websiteEnquirySchema.safeParse({ ...minimal, quantity: "-1" }).success,
    ).toBe(false);
    expect(
      websiteEnquirySchema.safeParse({ ...minimal, lengthMm: "0" }).success,
    ).toBe(false);
  });

  it("rejects oversized message", () => {
    expect(
      websiteEnquirySchema.safeParse({ ...minimal, message: "x".repeat(10_001) }).success,
    ).toBe(false);
  });
});

describe("validateEnquiry", () => {
  it("accepts email-only contact", () => {
    const data = validateEnquiry(minimal);
    expect(data.email).toBe(minimal.email);
  });

  it("accepts phone-only contact", () => {
    const data = validateEnquiry({ ...minimal, email: undefined, phone: "+35799123456" });
    expect(data.phone).toBe("+35799123456");
  });

  it("requires email or phone", () => {
    expect(() => validateEnquiry({ ...minimal, email: undefined })).toThrow(
      /email or phone/,
    );
  });

  it("throws ValidationError-shaped error on bad payload", () => {
    try {
      validateEnquiry({ name: "", message: "" });
      expect.unreachable("should have thrown");
    } catch (e) {
      expect(e).toMatchObject({ statusCode: 400, code: "VALIDATION_ERROR" });
    }
  });
});
