import { z } from "zod";

const optionalText = (max: number) =>
  z
    .string()
    .max(max)
    .optional()
    .transform((v) => (v === "" || v === undefined ? undefined : v))
    .optional();

export const createUserSchema = z.object({
  email: z.string().email().max(254),
  name: optionalText(120),
  password: z.string().min(10).max(200),
  roleIds: z.array(z.string().min(1)).max(50).optional(),
  isActive: z.boolean().optional(),
});

export const updateUserSchema = z.object({
  email: z.string().email().max(254).optional(),
  name: z
    .string()
    .max(120)
    .optional()
    .transform((v) => (v === "" || v === undefined ? undefined : v))
    .nullable()
    .optional(),
  isActive: z.boolean().optional(),
  roleIds: z.array(z.string().min(1)).max(50).optional(),
});

export const resetPasswordSchema = z.object({
  password: z.string().min(10).max(200),
});

export const listUsersQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().max(200).optional(),
  roleId: z.string().optional(),
  status: z.enum(["active", "inactive"]).optional(),
  sort: z.enum(["email", "name", "createdAt"]).default("createdAt"),
  dir: z.enum(["asc", "desc"]).default("desc"),
});

export type CreateUserInput = z.infer<typeof createUserSchema>;
export type UpdateUserInput = z.infer<typeof updateUserSchema>;
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;
export type ListUsersQuery = z.infer<typeof listUsersQuerySchema>;
