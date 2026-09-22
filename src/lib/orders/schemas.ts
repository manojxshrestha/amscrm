import { z } from "zod";

import { ORDER_STATUSES, ORDER_TEXT_MAX } from "./constants";

const statusValues = ORDER_STATUSES as unknown as [string, ...string[]];

export const orderItemInputSchema = z.object({
  productId: z.string().optional().or(z.literal("").transform(() => undefined)),
  quoteItemId: z.string().optional().or(z.literal("").transform(() => undefined)),
  description: z
    .string()
    .trim()
    .min(1, "Line description is required")
    .max(ORDER_TEXT_MAX.itemDescription),
  specification: z.record(z.string(), z.unknown()).optional(),
  quantity: z.number().int().positive("Quantity must be at least 1").default(1),
  unitPrice: z.number().nonnegative("Unit price cannot be negative"),
  discountPercent: z.number().min(0).max(100).default(0),
  sortOrder: z.number().int().default(0),
});

export type OrderItemInput = z.infer<typeof orderItemInputSchema>;

const orderItemsArray = z.array(orderItemInputSchema).min(1, "At least one line item is required");

export const createOrderSchema = z.object({
  customerId: z.string().min(1, "Customer is required"),
  contactId: z.string().optional().or(z.literal("").transform(() => undefined)),
  quoteId: z.string().optional().or(z.literal("").transform(() => undefined)),
  assignedToId: z.string().optional().or(z.literal("").transform(() => undefined)),
  currency: z.string().trim().length(3).default("EUR"),
  taxRatePercent: z.number().min(0).max(100).default(0),
  deliveryAddressLine1: z.string().trim().max(300).optional().transform((v) => (v === "" ? undefined : v)),
  deliveryAddressLine2: z.string().trim().max(300).optional().transform((v) => (v === "" ? undefined : v)),
  deliveryCity: z.string().trim().max(100).optional().transform((v) => (v === "" ? undefined : v)),
  deliveryPostalCode: z.string().trim().max(20).optional().transform((v) => (v === "" ? undefined : v)),
  deliveryCountry: z.string().trim().max(100).optional().transform((v) => (v === "" ? undefined : v)),
  requiredDate: z.iso.datetime().optional().nullable().or(z.literal("").transform(() => undefined)),
  notes: z.string().trim().max(ORDER_TEXT_MAX.notes).optional().transform((v) => (v === "" ? undefined : v)),
  internalNotes: z.string().trim().max(ORDER_TEXT_MAX.internalNotes).optional().transform((v) => (v === "" ? undefined : v)),
  items: orderItemsArray,
});

export type CreateOrderInput = z.infer<typeof createOrderSchema>;

export const updateOrderSchema = createOrderSchema
  .omit({ items: true, quoteId: true })
  .partial()
  .extend({ items: orderItemsArray.optional() });

export type UpdateOrderInput = z.infer<typeof updateOrderSchema>;

export const changeOrderStatusSchema = z.object({
  status: z.enum(statusValues),
  reason: z
    .string()
    .trim()
    .max(ORDER_TEXT_MAX.reason)
    .optional()
    .transform((v) => (v === "" ? undefined : v)),
});

export type ChangeOrderStatusInput = z.infer<typeof changeOrderStatusSchema>;

export const assignOrderSchema = z.object({
  assignedToId: z.string().optional().nullable(),
});

export type AssignOrderInput = z.infer<typeof assignOrderSchema>;

export const listOrdersQuerySchema = z.object({
  q: z.string().trim().max(200).optional(),
  status: z.enum(statusValues).optional(),
  customerId: z.string().optional(),
  assignedToId: z.string().optional(),
  filter: z.enum(["open", "all", ...statusValues]).default("open"),
  includeArchived: z.coerce.boolean().default(false),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  sort: z.enum(["orderNumber", "status", "total", "createdAt", "requiredDate"]).default("createdAt"),
  order: z.enum(["asc", "desc"]).default("desc"),
});

export type ListOrdersQuery = z.infer<typeof listOrdersQuerySchema>;

export const addOrderItemSchema = orderItemInputSchema;
export type AddOrderItemInput = z.infer<typeof addOrderItemSchema>;

export const updateOrderItemSchema = orderItemInputSchema.partial();
export type UpdateOrderItemInput = z.infer<typeof updateOrderItemSchema>;

/** Convert accepted quotation → order (Phase 9). */
export const convertQuoteSchema = z.object({
  requiredDate: z.iso.datetime().optional().nullable().or(z.literal("").transform(() => undefined)),
  deliveryAddressLine1: z.string().trim().max(300).optional().transform((v) => (v === "" ? undefined : v)),
  deliveryCity: z.string().trim().max(100).optional().transform((v) => (v === "" ? undefined : v)),
  deliveryCountry: z.string().trim().max(100).optional().transform((v) => (v === "" ? undefined : v)),
  notes: z.string().trim().max(ORDER_TEXT_MAX.notes).optional().transform((v) => (v === "" ? undefined : v)),
  assignedToId: z.string().optional().or(z.literal("").transform(() => undefined)),
});

export type ConvertQuoteInput = z.infer<typeof convertQuoteSchema>;
