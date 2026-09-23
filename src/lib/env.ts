import "server-only";
import { z } from "zod";

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  LOG_LEVEL: z
    .enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"])
    .default("info"),
  DATABASE_URL: z.string().min(1, "DATABASE_URL is required"),
  NEXT_PUBLIC_APP_URL: z.string().url().default("http://localhost:3000"),
  AUTH_SECRET: z.string().min(16, "AUTH_SECRET must be at least 16 characters"),
  /// Shared secret for the website → CRM enquiry webhook (HMAC). Min 32 chars when set.
  WEBSITE_WEBHOOK_SECRET: z.string().min(32).optional(),
  /// Bearer secret for internal job triggers (e.g. /api/jobs/reminders). Min 16 chars when set.
  CRON_SECRET: z.string().min(16).optional(),
  /// Meta app secret — verifies X-Hub-Signature-256 on Facebook/Instagram/WhatsApp webhooks.
  META_APP_SECRET: z.string().min(1).optional(),
  /// Shared verify token Meta sends on GET webhook subscription handshake.
  META_WEBHOOK_VERIFY_TOKEN: z.string().min(8).optional(),
  /// Document storage backend: local (dev) or s3 (future). Storage root for local driver.
  FILE_STORAGE_DRIVER: z.enum(["local", "s3"]).default("local"),
  FILE_STORAGE_DIR: z.string().min(1).default("var/storage"),
  FILE_MAX_BYTES: z.coerce.number().int().positive().default(10 * 1024 * 1024),
});

const parsed = envSchema.safeParse({
  NODE_ENV: process.env.NODE_ENV,
  LOG_LEVEL: process.env.LOG_LEVEL,
  DATABASE_URL: process.env.DATABASE_URL,
  NEXT_PUBLIC_APP_URL: process.env.NEXT_PUBLIC_APP_URL,
  AUTH_SECRET: process.env.AUTH_SECRET ?? "dev-only-secret-change-in-production-0123456789abcdef",
  WEBSITE_WEBHOOK_SECRET: process.env.WEBSITE_WEBHOOK_SECRET || undefined,
  CRON_SECRET: process.env.CRON_SECRET || undefined,
  META_APP_SECRET: process.env.META_APP_SECRET || undefined,
  META_WEBHOOK_VERIFY_TOKEN: process.env.META_WEBHOOK_VERIFY_TOKEN || undefined,
  FILE_STORAGE_DRIVER: process.env.FILE_STORAGE_DRIVER || undefined,
  FILE_STORAGE_DIR: process.env.FILE_STORAGE_DIR || undefined,
  FILE_MAX_BYTES: process.env.FILE_MAX_BYTES || undefined,
});

if (!parsed.success) {
  const issues = parsed.error.issues
    .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
    .join("; ");
  throw new Error(`Invalid environment configuration: ${issues}`);
}

export const env = parsed.data;
