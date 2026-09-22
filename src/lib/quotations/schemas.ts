import { z } from "zod";

import { QUOTE_STATUSES, QUOTE_TEXT_MAX } from "./constants";

const statusValues = QUOTE_STATUSES as unknown as [string, ...string[]];

/** Line item input (quantity, unit price, optional % discount). */
export const quoteItemInputSchema = z.object({
  productId: z.string().optional().or(z.literal("").transform(() => undefined)),
  description: z
    .string()
    .trim()
    .min(1, "Line description is required")
    .max(QUOTE_TEXT_MAX.itemDescription),
  specification: z.record(z.string(), z.unknown()).optional(),
  quantity: z.number().int().positive("Quantity must be at least 1").default(1),
  unitPrice: z.number().nonnegative("Unit price cannot be negative"),
  discountPercent: z
    .number()
    .min(0)
    .max(100, "Discount cannot exceed 100%")
    .default(0),
  sortOrder: z.number().int().default(0),
});

export type QuoteItemInput = z.infer<typeof quoteItemInputSchema>;

const quoteItemsArray = z
  .array(quoteItemInputSchema)
  .min(1, "At least one line item is required");

/** Create quotation (draft). Totals are computed server-side. */
export const createQuoteSchema = z.object({
  customerId: z.string().min(1, "Customer is required"),
  contactId: z.string().optional().or(z.literal("").transform(() => undefined)),
  leadId: z.string().optional().or(z.literal("").transform(() => undefined)),
  assignedToId: z.string().optional().or(z.literal("").transform(() => undefined)),
  currency: z.string().trim().length(3).default("EUR"),
  taxRatePercent: z.number().min(0).max(100).default(0),
  notes: z
    .string()
    .trim()
    .max(QUOTE_TEXT_MAX.notes)
    .optional()
    .transform((v) => (v === "" ? undefined : v)),
  internalNotes: z
    .string()
    .trim()
    .max(QUOTE_TEXT_MAX.internalNotes)
    .optional()
    .transform((v) => (v === "" ? undefined : v)),
  terms: z
    .string()
    .trim()
    .max(QUOTE_TEXT_MAX.terms)
    .optional()
    .transform((v) => (v === "" ? undefined : v)),
  validUntil: z.iso.datetime().optional().nullable().or(z.literal("").transform(() => undefined)),
  items: quoteItemsArray,
});

export type CreateQuoteInput = z.infer<typeof createQuoteSchema>;

/** Update open draft/negotiation quote (header fields only; items via separate endpoints). */
export const updateQuoteSchema = createQuoteSchema
  .omit({ items: true })
  .partial()
  .extend({
    items: quoteItemsArray.optional(),
  });

export type UpdateQuoteInput = z.infer<typeof updateQuoteSchema>;

/** Status transition with optional reason (required for reject/cancel). */
export const changeQuoteStatusSchema = z.object({
  status: z.enum(statusValues),
  reason: z
    .string()
    .trim()
    .max(QUOTE_TEXT_MAX.reason)
    .optional()
    .transform((v) => (v === "" ? undefined : v)),
  notes: z
    .string()
    .trim()
    .max(QUOTE_TEXT_MAX.notes)
    .optional()
    .transform((v) => (v === "" ? undefined : v)),
});

export type ChangeQuoteStatusInput = z.infer<typeof changeQuoteStatusSchema>;

export const assignQuoteSchema = z.object({
  assignedToId: z.string().optional().nullable(),
});

export type AssignQuoteInput = z.infer<typeof assignQuoteSchema>;

/** List/query filters. */
export const listQuotesQuerySchema = z.object({
  q: z.string().trim().max(200).optional(),
  status: z.enum(statusValues).optional(),
  customerId: z.string().optional(),
  assignedToId: z.string().optional(),
  /** "open" = draft/sent/viewed/negotiation; "all" includes archived. */
  filter: z.enum(["open", "all", ...statusValues]).default("open"),
  includeArchived: z.coerce.boolean().default(false),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  sort: z.enum(["quoteNumber", "status", "total", "createdAt", "validUntil"]).default("createdAt"),
  order: z.enum(["asc", "desc"]).default("desc"),
});

export type ListQuotesQuery = z.infer<typeof listQuotesQuerySchema>;

/** Add a single line item to an existing quote. */
export const addQuoteItemSchema = quoteItemInputSchema;

export type AddQuoteItemInput = z.infer<typeof addQuoteItemSchema>;

export const updateQuoteItemSchema = quoteItemInputSchema.partial();

export type UpdateQuoteItemInput = z.infer<typeof updateQuoteItemSchema>;

/** Create revision snapshot reason (when branching or forcing a version bump). */
export const createRevisionSchema = z.object({
  reason: z
    .string()
    .trim()
    .min(1, "Reason is required")
    .max(QUOTE_TEXT_MAX.reason),
});

export type CreateRevisionInput = z.infer<typeof createRevisionSchema>;
