import { z } from "zod";

import {
  PRODUCT_AVAILABILITY,
  PRODUCT_FILE_KINDS,
  PRODUCT_TEXT_MAX,
  PRODUCT_TYPES,
} from "./constants";

const productTypeValues = PRODUCT_TYPES.map((t) => t.value) as [string, ...string[]];
const availabilityValues = PRODUCT_AVAILABILITY.map((a) => a.value) as [
  string,
  ...string[],
];
const fileKindValues = PRODUCT_FILE_KINDS.map((k) => k.value) as [string, ...string[]];

/** Trim string; empty → undefined for optional text fields. */
function optionalText(max: number) {
  return z
    .string()
    .trim()
    .max(max, `Must be at most ${max} characters`)
    .optional()
    .transform((v) => (v === "" ? undefined : v));
}

/** Create product payload (admin / catalogue manager). */
export const createProductSchema = z.object({
  sku: z
    .string()
    .trim()
    .min(1, "SKU is required")
    .max(PRODUCT_TEXT_MAX.sku, "SKU is too long"),
  name: z
    .string()
    .trim()
    .min(1, "Name is required")
    .max(PRODUCT_TEXT_MAX.name, "Name is too long"),
  description: optionalText(PRODUCT_TEXT_MAX.description),
  productType: z.enum(productTypeValues).default("off_the_shelf"),
  categoryId: z.string().cuid().optional().or(z.literal("").transform(() => undefined)),
  subcategory: optionalText(PRODUCT_TEXT_MAX.name),
  material: optionalText(PRODUCT_TEXT_MAX.material),
  lengthMm: z.number().nonnegative().optional().nullable(),
  widthMm: z.number().nonnegative().optional().nullable(),
  heightMm: z.number().nonnegative().optional().nullable(),
  customAttributes: z.record(z.string(), z.unknown()).optional(),
  priceEur: z.number().nonnegative().optional().nullable(),
  currency: z.string().trim().length(3).default("EUR"),
  minOrderQty: z.number().int().positive().optional().nullable(),
  availability: z.enum(availabilityValues).default("made_to_order"),
  isActive: z.boolean().default(true),
  notes: optionalText(PRODUCT_TEXT_MAX.notes),
});

export type CreateProductInput = z.infer<typeof createProductSchema>;

/** Update product payload (partial). */
export const updateProductSchema = createProductSchema.partial();

export type UpdateProductInput = z.infer<typeof updateProductSchema>;

/** List/query filters. */
export const productListQuerySchema = z.object({
  q: z.string().trim().max(200).optional(),
  productType: z.enum(productTypeValues).optional(),
  categoryId: z.string().optional(),
  availability: z.enum(availabilityValues).optional(),
  status: z.enum(["active", "archived", "all"]).default("active"),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
  sort: z.enum(["sku", "name", "createdAt", "priceEur"]).default("createdAt"),
  dir: z.enum(["asc", "desc"]).default("desc"),
});

export type ProductListQuery = z.infer<typeof productListQuerySchema>;

/** Create product category (admin-managed; not hard-coded). */
export const createCategorySchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(PRODUCT_TEXT_MAX.name),
  slug: z
    .string()
    .trim()
    .min(1)
    .max(PRODUCT_TEXT_MAX.sku)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Slug must be lowercase kebab-case"),
  description: optionalText(PRODUCT_TEXT_MAX.description),
  parentId: z.string().optional().or(z.literal("").transform(() => undefined)),
  sortOrder: z.number().int().default(0),
  isActive: z.boolean().default(true),
});

export type CreateCategoryInput = z.infer<typeof createCategorySchema>;

export const updateCategorySchema = createCategorySchema.partial();

export type UpdateCategoryInput = z.infer<typeof updateCategorySchema>;

/** Flexible product specification row (extensible without schema changes). */
export const createSpecSchema = z.object({
  key: z
    .string()
    .trim()
    .min(1, "Key is required")
    .max(100)
    .regex(/^[a-zA-Z0-9_]+$/, "Key must be alphanumeric or underscore"),
  label: z.string().trim().min(1, "Label is required").max(200),
  value: optionalText(2000),
  group: optionalText(100),
  sortOrder: z.number().int().default(0),
});

export type CreateSpecInput = z.infer<typeof createSpecSchema>;

export const updateSpecSchema = createSpecSchema.partial();

export type UpdateSpecInput = z.infer<typeof updateSpecSchema>;

/** Product file metadata (actual upload storage deferred). */
export const createProductFileSchema = z.object({
  kind: z.enum(fileKindValues).default("image"),
  fileName: z.string().trim().min(1).max(255),
  mimeType: optionalText(255),
  sizeBytes: z.number().int().nonnegative().optional().nullable(),
  storageKey: optionalText(512),
  url: optionalText(2048),
});

export type CreateProductFileInput = z.infer<typeof createProductFileSchema>;
