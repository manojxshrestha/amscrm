import { describe, expect, it } from "vitest";
import { isPublicPath } from "@/lib/auth/public-paths";

describe("isPublicPath", () => {
  it("allows login and health check", () => {
    expect(isPublicPath("/login")).toBe(true);
    expect(isPublicPath("/api/health")).toBe(true);
  });

  it("allows the signed website enquiry webhook", () => {
    expect(isPublicPath("/api/integrations/enquiry")).toBe(true);
  });

  it("allows the Meta social webhook", () => {
    expect(isPublicPath("/api/integrations/meta/webhook")).toBe(true);
  });

  it("allows NextAuth routes", () => {
    expect(isPublicPath("/api/auth/session")).toBe(true);
    expect(isPublicPath("/api/auth/signin")).toBe(true);
  });

  it("protects all other pages and APIs", () => {
    expect(isPublicPath("/dashboard")).toBe(false);
    expect(isPublicPath("/leads")).toBe(false);
    expect(isPublicPath("/api/leads")).toBe(false);
    expect(isPublicPath("/api/integrations/other")).toBe(false);
    expect(isPublicPath("/loginx")).toBe(false);
    expect(isPublicPath("/api/auth")).toBe(false);
  });
});
