import { z } from "zod";

export const listAuditQuery = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(25),
  action: z.string().max(64).optional(),
  entityType: z.string().max(64).optional(),
  entityId: z.string().max(128).optional(),
  userId: z.string().max(64).optional(),
  q: z.string().max(200).optional(),
});

export type ListAuditQueryInput = z.infer<typeof listAuditQuery>;
