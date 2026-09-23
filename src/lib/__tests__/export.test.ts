import { describe, expect, it } from "vitest";
import { toCsv } from "../export";

describe("toCsv", () => {
  it("returns empty string for empty data", () => {
    expect(toCsv([])).toBe("");
  });

  it("builds header and rows", () => {
    const csv = toCsv([
      { name: "Acme", total: 100 },
      { name: "Beta", total: 200 },
    ]);
    const lines = csv.split("\r\n");
    expect(lines[0]).toBe("name,total");
    expect(lines[1]).toBe("Acme,100");
    expect(lines[2]).toBe("Beta,200");
  });

  it("escapes commas and quotes", () => {
    const csv = toCsv([{ note: 'Say "hi", please' }]);
    expect(csv).toContain('"Say ""hi"", please"');
  });

  it("handles null/undefined", () => {
    const csv = toCsv([{ a: null, b: undefined }]);
    expect(csv.split("\r\n")[1]).toBe(",");
  });
});
