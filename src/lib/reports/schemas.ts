import { z } from "zod";

export const reportQuery = z.object({
  dateFrom: z.coerce.date().optional(),
  dateTo: z.coerce.date().optional(),
});
export type ReportQuery = z.infer<typeof reportQuery>;
