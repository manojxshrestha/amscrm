import { describe, expect, it } from "vitest";
import { hashPassword, verifyPassword } from "@/lib/password";

describe("password hashing", () => {
  it("hashes and verifies correctly", async () => {
    const hash = await hashPassword("Secret123!");
    expect(hash).toMatch(/^\$2[aby]\$/);
    expect(await verifyPassword("Secret123!", hash)).toBe(true);
  });

  it("rejects wrong password", async () => {
    const hash = await hashPassword("Secret123!");
    expect(await verifyPassword("wrong", hash)).toBe(false);
  });

  it("rejects malformed stored hash", async () => {
    expect(await verifyPassword("x", "not-a-hash")).toBe(false);
    expect(await verifyPassword("x", "")).toBe(false);
  });

  it("produces unique hashes for same password", async () => {
    const a = await hashPassword("same");
    const b = await hashPassword("same");
    expect(a).not.toBe(b);
  });
});
