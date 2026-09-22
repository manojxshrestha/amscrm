import { z } from "zod";
import {
  FOLLOW_UP_STATUSES,
  FOLLOW_UP_TYPES,
  LEAD_PRIORITIES,
  LEAD_SOURCES,
  LEAD_STATUSES,
} from "@/lib/leads/constants";

const optionalTrimmed = z.string().trim().max(500).optional().or(z.literal(""));

export const createLeadSchema = z.object({
  title: z.string().trim().min(2, "Title must be at least 2 characters").max(200),
  status: z.enum(LEAD_STATUSES).default("new"),
  source: z.enum(LEAD_SOURCES).optional().nullable(),
  priority: z.enum(LEAD_PRIORITIES).default("medium"),
  contactName: optionalTrimmed.nullable(),
  email: z.string().trim().email("Invalid email").max(254).optional().or(z.literal("")).nullable(),
  phone: optionalTrimmed.nullable(),
  company: optionalTrimmed.nullable(),
  requirementNotes: z.string().trim().max(5000).optional().or(z.literal("")).nullable(),
  notes: z.string().trim().max(5000).optional().or(z.literal("")).nullable(),
  assignedToId: z.string().min(1).optional().nullable(),
  followUpAt: z.iso.datetime().optional().nullable(),
});

export const updateLeadSchema = createLeadSchema.partial().extend({
  archived: z.boolean().optional(),
});

export const changeStatusSchema = z.object({
  status: z.enum(LEAD_STATUSES),
  reason: z.string().trim().max(1000).optional().or(z.literal("")),
  notes: z.string().trim().max(2000).optional().or(z.literal("")),
});

export const assignLeadSchema = z.object({
  assignedToId: z.string().min(1).nullable(),
});

export const createActivitySchema = z.object({
  type: z.enum(["note", "email", "call", "meeting"]).default("note"),
  title: z.string().trim().min(1).max(200),
  description: z.string().trim().max(5000).optional().or(z.literal("")).nullable(),
});

export const listLeadsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  q: z.string().trim().max(200).optional(),
  status: z.string().trim().max(50).optional(),
  priority: z.enum(LEAD_PRIORITIES).optional(),
  assignedToId: z.string().trim().max(50).optional(),
  sort: z.enum(["createdAt", "updatedAt", "title", "status"]).default("createdAt"),
  order: z.enum(["asc", "desc"]).default("desc"),
  includeArchived: z.coerce.boolean().default(false),
});

export const createFollowUpSchema = z.object({
  type: z.enum(FOLLOW_UP_TYPES).default("lead_followup"),
  title: z.string().trim().min(2).max(200),
  notes: z.string().trim().max(2000).optional().or(z.literal("")).nullable(),
  dueDate: z.iso.datetime(),
  dueTime: z
    .string()
    .regex(/^\d{2}:\d{2}$/, "Time must be HH:mm")
    .optional()
    .nullable(),
  leadId: z.string().min(1).optional().nullable(),
  assignedToId: z.string().min(1).optional().nullable(),
});

export const updateFollowUpSchema = z.object({
  title: z.string().trim().min(2).max(200).optional(),
  notes: z.string().trim().max(2000).optional().or(z.literal("")).nullable(),
  dueDate: z.iso.datetime().optional(),
  dueTime: z
    .string()
    .regex(/^\d{2}:\d{2}$/)
    .optional()
    .nullable(),
  status: z.enum(FOLLOW_UP_STATUSES).optional(),
  assignedToId: z.string().min(1).optional().nullable(),
});

export type CreateLeadInput = z.infer<typeof createLeadSchema>;
export type UpdateLeadInput = z.infer<typeof updateLeadSchema>;
export type ChangeStatusInput = z.infer<typeof changeStatusSchema>;
export type AssignLeadInput = z.infer<typeof assignLeadSchema>;
export type CreateActivityInput = z.infer<typeof createActivitySchema>;
export type ListLeadsQuery = z.infer<typeof listLeadsQuerySchema>;
export type CreateFollowUpInput = z.infer<typeof createFollowUpSchema>;
export type UpdateFollowUpInput = z.infer<typeof updateFollowUpSchema>;
