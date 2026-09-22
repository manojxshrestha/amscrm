import { z } from "zod";

export const listNotificationsQuery = z.object({
  /// "all" | "unread"
  filter: z.enum(["all", "unread"]).default("all"),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});

export type ListNotificationsQuery = z.infer<typeof listNotificationsQuery>;

export const markAllReadSchema = z.object({
  /// Optional: only mark a specific type
  type: z.string().max(64).optional(),
});
