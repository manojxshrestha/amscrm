import { z } from "zod";

import { isPermissionCode } from "@/lib/rbac/permissions";

const permissionCode = z.string().min(1).max(64).refine(isPermissionCode, {
  message: "Unknown permission code",
});

const optionalText = (max: number) =>
  z
    .string()
    .max(max)
    .optional()
    .transform((v) => (v === "" || v === undefined ? undefined : v))
    .optional();

export const createRoleSchema = z.object({
  name: z
    .string()
    .min(2)
    .max(64)
    .regex(/^[a-z][a-z0-9_]*$/, "Use lowercase letters, numbers, and underscores"),
  description: optionalText(500),
  permissionCodes: z.array(permissionCode).max(200).optional(),
});

export const updateRoleSchema = z.object({
  name: z
    .string()
    .min(2)
    .max(64)
    .regex(/^[a-z][a-z0-9_]*$/, "Use lowercase letters, numbers, and underscores")
    .optional(),
  description: z
    .string()
    .max(500)
    .optional()
    .transform((v) => (v === "" || v === undefined ? undefined : v))
    .nullable()
    .optional(),
});

export const setRolePermissionsSchema = z.object({
  permissionCodes: z.array(permissionCode).max(200),
});

export type CreateRoleInput = z.infer<typeof createRoleSchema>;
export type UpdateRoleInput = z.infer<typeof updateRoleSchema>;
export type SetRolePermissionsInput = z.infer<typeof setRolePermissionsSchema>;
