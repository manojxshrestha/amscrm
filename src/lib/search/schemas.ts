import { z } from "zod";

export const SEARCH_TYPES = [
  "lead",
  "customer",
  "product",
  "quotation",
  "order",
  "task",
  "ticket",
] as const;

export type SearchType = (typeof SEARCH_TYPES)[number];

export function isSearchType(value: string): value is SearchType {
  return (SEARCH_TYPES as readonly string[]).includes(value);
}

export const globalSearchQuerySchema = z.object({
  q: z
    .string()
    .trim()
    .min(2, "Search query must be at least 2 characters")
    .max(100, "Search query must be at most 100 characters"),
  types: z.string().trim().max(200).optional(),
  limit: z.coerce.number().int().min(1).max(20).default(5),
});

export type GlobalSearchQuery = z.infer<typeof globalSearchQuerySchema>;
