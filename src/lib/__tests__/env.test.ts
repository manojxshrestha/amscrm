import { describe, expect, it } from "vitest";
import { env } from "@/lib/env";

describe("env", () => {
  it("loads validated environment variables", () => {
    expect(env.DATABASE_URL).toBeTruthy();
    expect(env.NODE_ENV).toBe("test");
    expect(env.NEXT_PUBLIC_APP_URL).toMatch(/^https?:\/\//);
  });

  it("LOG_LEVEL defaults to silent in tests", () => {
    expect(env.LOG_LEVEL).toBe("silent");
  });
});
