export const REPORT_CATEGORIES = ["sales", "operations", "customers", "staff"] as const;
export type ReportCategory = (typeof REPORT_CATEGORIES)[number];

export const REPORT_CATEGORY_LABELS: Record<ReportCategory, string> = {
  sales: "Sales",
  operations: "Operations",
  customers: "Customers",
  staff: "Staff",
};

export const REPORT_KEYS = [
  "lead-status",
  "lead-conversion",
  "quote-status",
  "quote-conversion",
  "sales-by-customer",
  "sales-by-employee",
  "sales-by-product",
  "revenue-summary",
  "order-status",
  "delayed-orders",
  "new-customers",
  "customer-activity",
  "attendance-summary",
  "leave-summary",
  "task-summary",
] as const;
export type ReportKey = (typeof REPORT_KEYS)[number];

export function isReportKey(value: string): value is ReportKey {
  return (REPORT_KEYS as readonly string[]).includes(value);
}

export type ReportColumnType = "text" | "number" | "money";

export type ReportColumn = {
  key: string;
  label: string;
  type: ReportColumnType;
};

export type ReportRow = Record<string, string | number | null>;

export type ReportDateRange = {
  from?: Date;
  to?: Date;
};
