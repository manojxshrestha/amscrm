import { z } from "zod";
import {
  CUSTOMER_ACTIVITY_TYPES,
  CUSTOMER_STATUSES,
  CUSTOMER_TYPES,
} from "@/lib/customers/constants";

const optionalTrimmed = z.string().trim().max(500).optional().or(z.literal(""));

const addressSchema = {
  addressLine1: optionalTrimmed.nullable(),
  addressLine2: optionalTrimmed.nullable(),
  city: optionalTrimmed.nullable(),
  postalCode: optionalTrimmed.nullable(),
  country: optionalTrimmed.nullable(),
};

export const createCustomerSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(200),
  type: z.enum(CUSTOMER_TYPES).default("company"),
  status: z.enum(CUSTOMER_STATUSES).default("active"),
  email: z.string().trim().email("Invalid email").max(254).optional().or(z.literal("")).nullable(),
  phone: optionalTrimmed.nullable(),
  website: optionalTrimmed.nullable(),
  taxId: optionalTrimmed.nullable(),
  industry: optionalTrimmed.nullable(),
  notes: z.string().trim().max(5000).optional().or(z.literal("")).nullable(),
  assignedToId: z.string().min(1).optional().nullable(),
  billing: z
    .object(addressSchema)
    .partial()
    .optional()
    .nullable(),
  delivery: z
    .object(addressSchema)
    .partial()
    .optional()
    .nullable(),
});

export const updateCustomerSchema = createCustomerSchema.partial().extend({
  archived: z.boolean().optional(),
});

export const changeCustomerStatusSchema = z.object({
  status: z.enum(CUSTOMER_STATUSES),
  notes: z.string().trim().max(2000).optional().or(z.literal("")),
});

export const assignCustomerSchema = z.object({
  assignedToId: z.string().min(1).nullable(),
});

export const createCustomerActivitySchema = z.object({
  type: z.enum(CUSTOMER_ACTIVITY_TYPES).default("note"),
  title: z.string().trim().min(1).max(200),
  description: z.string().trim().max(5000).optional().or(z.literal("")).nullable(),
});

export const listCustomersQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  q: z.string().trim().max(200).optional(),
  status: z.enum(CUSTOMER_STATUSES).optional(),
  type: z.enum(CUSTOMER_TYPES).optional(),
  assignedToId: z.string().trim().max(50).optional(),
  sort: z.enum(["createdAt", "updatedAt", "name", "status"]).default("createdAt"),
  order: z.enum(["asc", "desc"]).default("desc"),
  includeArchived: z.coerce.boolean().default(false),
});

export const createContactSchema = z.object({
  firstName: z.string().trim().min(1).max(100),
  lastName: z.string().trim().max(100).optional().or(z.literal("")).nullable(),
  email: z.string().trim().email("Invalid email").max(254).optional().or(z.literal("")).nullable(),
  phone: optionalTrimmed.nullable(),
  role: optionalTrimmed.nullable(),
  isPrimary: z.boolean().default(false),
  notes: z.string().trim().max(2000).optional().or(z.literal("")).nullable(),
});

export const updateContactSchema = createContactSchema.partial();

export type CreateCustomerInput = z.infer<typeof createCustomerSchema>;
export type UpdateCustomerInput = z.infer<typeof updateCustomerSchema>;
export type ChangeCustomerStatusInput = z.infer<typeof changeCustomerStatusSchema>;
export type AssignCustomerInput = z.infer<typeof assignCustomerSchema>;
export type CreateCustomerActivityInput = z.infer<typeof createCustomerActivitySchema>;
export type ListCustomersQuery = z.infer<typeof listCustomersQuerySchema>;
export type CreateContactInput = z.infer<typeof createContactSchema>;
export type UpdateContactInput = z.infer<typeof updateContactSchema>;
