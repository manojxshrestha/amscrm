import { z } from "zod";

import { ValidationError } from "@/lib/errors";

/**
 * Website enquiry payload (AMS Box public site → CRM webhook).
 * Optional text fields coerce empty strings to undefined.
 */
function optionalText(max: number) {
  return z
    .string()
    .max(max)
    .optional()
    .transform((v) => (v === "" || v === undefined ? undefined : v));
}

export const websiteEnquirySchema = z.object({
  /// Required: how we contact the enquirer (at least one of email/phone enforced below)
  name: z.string().min(1).max(200),
  company: optionalText(200),
  email: z
    .string()
    .email()
    .max(320)
    .optional()
    .transform((v) => (v === "" || v === undefined ? undefined : v)),
  phone: optionalText(50),

  /// Packaging requirement
  message: z.string().min(1).max(10000),
  productCategory: optionalText(120),
  productType: optionalText(120),

  quantity: z.coerce
    .number()
    .int()
    .positive()
    .max(10_000_000)
    .optional()
    .transform((v) => (v === undefined || Number.isNaN(v) ? undefined : v)),
  lengthMm: z.coerce
    .number()
    .positive()
    .max(100_000)
    .optional()
    .transform((v) => (v === undefined || Number.isNaN(v) ? undefined : v)),
  widthMm: z.coerce
    .number()
    .positive()
    .max(100_000)
    .optional()
    .transform((v) => (v === undefined || Number.isNaN(v) ? undefined : v)),
  heightMm: z.coerce
    .number()
    .positive()
    .max(100_000)
    .optional()
    .transform((v) => (v === undefined || Number.isNaN(v) ? undefined : v)),

  requiredBy: z.coerce.date().optional(),
  /// Client-generated id for idempotency (also usable as Idempotency-Key header)
  requestId: z.string().min(8).max(128).optional(),
  /// Honeypot field — bots fill this; if present the webhook accepts and drops silently
  website: optionalText(200),
});

export type WebsiteEnquiryInput = z.infer<typeof websiteEnquirySchema>;

export function validateEnquiry(body: unknown): WebsiteEnquiryInput {
  const parsed = websiteEnquirySchema.safeParse(body);
  if (!parsed.success) {
    const message = parsed.error.issues
      .map((i) => `${i.path.join(".") || "body"}: ${i.message}`)
      .join("; ");
    throw new ValidationError(message || "Invalid enquiry payload");
  }
  const data = parsed.data;
  if (!data.email && !data.phone) {
    throw new ValidationError("email or phone is required");
  }
  return data;
}
