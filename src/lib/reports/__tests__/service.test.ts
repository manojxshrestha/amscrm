import { describe, expect, it } from "vitest";
import { REPORT_CATEGORIES, REPORT_KEYS, isReportKey } from "@/lib/reports/constants";
import { reportQuery } from "@/lib/reports/schemas";
import {
  filterReportsForPermissions,
  getReportDefinition,
  listReportDefinitions,
} from "@/lib/reports/service";

describe("report constants", () => {
  it("has unique report keys", () => {
    expect(new Set(REPORT_KEYS).size).toBe(REPORT_KEYS.length);
  });

  it("isReportKey guards known keys", () => {
    expect(isReportKey("lead-status")).toBe(true);
    expect(isReportKey("nope")).toBe(false);
  });

  it("categories are sales/operations/customers/staff", () => {
    expect([...REPORT_CATEGORIES]).toEqual(["sales", "operations", "customers", "staff"]);
  });
});

describe("reportQuery", () => {
  it("applies no defaults when empty", () => {
    const parsed = reportQuery.parse({});
    expect(parsed.dateFrom).toBeUndefined();
    expect(parsed.dateTo).toBeUndefined();
  });

  it("coerces date strings", () => {
    const parsed = reportQuery.parse({ dateFrom: "2026-01-01", dateTo: "2026-01-31" });
    expect(parsed.dateFrom).toBeInstanceOf(Date);
    expect(parsed.dateTo).toBeInstanceOf(Date);
  });

  it("rejects invalid dates", () => {
    expect(reportQuery.safeParse({ dateFrom: "not-a-date" }).success).toBe(false);
  });
});

describe("report catalog", () => {
  it("every REPORT_KEYS entry has a definition", () => {
    for (const key of REPORT_KEYS) {
      expect(getReportDefinition(key)).not.toBeNull();
    }
  });

  it("unknown key returns null", () => {
    expect(getReportDefinition("does-not-exist")).toBeNull();
  });

  it("definitions expose metadata without loaders leaking into list", () => {
    const list = listReportDefinitions();
    expect(list.length).toBe(REPORT_KEYS.length);
    for (const meta of list) {
      expect(meta).toHaveProperty("key");
      expect(meta).toHaveProperty("title");
      expect(meta).toHaveProperty("category");
      expect(meta).toHaveProperty("permission");
      expect(meta).toHaveProperty("columns");
      expect(meta).not.toHaveProperty("load");
    }
  });

  it("definitions have unique keys and non-empty columns", () => {
    const list = listReportDefinitions();
    expect(new Set(list.map((r) => r.key)).size).toBe(list.length);
    for (const meta of list) {
      expect(meta.columns.length).toBeGreaterThan(0);
      expect(REPORT_CATEGORIES).toContain(meta.category);
    }
  });
});

describe("filterReportsForPermissions", () => {
  const list = listReportDefinitions();

  it("returns empty without reports.view", () => {
    expect(filterReportsForPermissions(list, ["leads.view", "orders.view"])).toEqual([]);
  });

  it("returns only reports whose module permission is held", () => {
    const result = filterReportsForPermissions(list, ["reports.view", "leads.view"]);
    expect(result.length).toBeGreaterThan(0);
    for (const r of result) {
      expect(r.permission).toBe("leads.view");
    }
  });

  it("super admin sees everything", () => {
    const perms = ["reports.view", ...new Set(list.map((r) => r.permission))];
    const result = filterReportsForPermissions(list, perms);
    expect(result.length).toBe(list.length);
  });
});
