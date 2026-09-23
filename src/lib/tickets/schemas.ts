import { z } from "zod";
import { TICKET_PRIORITIES, TICKET_SOURCES, TICKET_STATUSES } from "./constants";

function optionalText(max: number) {
  return z
    .string()
    .max(max)
    .optional()
    .transform((v) => (v === "" || v === undefined ? undefined : v))
    .optional();
}

function optionalId() {
  return z
    .string()
    .optional()
    .transform((v) => (v === "" || v === undefined ? undefined : v))
    .optional();
}

export const listTicketsQuery = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
  q: z.string().max(200).optional(),
  status: z.enum(TICKET_STATUSES).optional(),
  priority: z.enum(TICKET_PRIORITIES).optional(),
  source: z.enum(TICKET_SOURCES).optional(),
  assignedToId: optionalId(),
  customerId: optionalId(),
  orderId: optionalId(),
  sort: z.enum(["createdAt", "updatedAt", "priority", "status"]).default("createdAt"),
  dir: z.enum(["asc", "desc"]).default("desc"),
});
export type ListTicketsQuery = z.infer<typeof listTicketsQuery>;

export const createTicket = z.object({
  subject: z.string().min(1).max(300),
  description: optionalText(10000),
  priority: z.enum(TICKET_PRIORITIES).default("medium"),
  source: z.enum(TICKET_SOURCES).default("internal"),
  assignedToId: optionalId(),
  customerId: optionalId(),
  contactId: optionalId(),
  leadId: optionalId(),
  quoteId: optionalId(),
  orderId: optionalId(),
  internalNotes: optionalText(5000),
});
export type CreateTicketInput = z.infer<typeof createTicket>;

export const updateTicket = z.object({
  subject: z.string().min(1).max(300).optional(),
  description: optionalText(10000),
  priority: z.enum(TICKET_PRIORITIES).optional(),
  assignedToId: z
    .string()
    .nullable()
    .optional()
    .transform((v) => (v === "" ? null : v))
    .optional(),
  internalNotes: optionalText(5000),
});
export type UpdateTicketInput = z.infer<typeof updateTicket>;

export const changeTicketStatus = z.object({
  status: z.enum(TICKET_STATUSES),
  resolution: optionalText(5000),
});
export type ChangeTicketStatusInput = z.infer<typeof changeTicketStatus>;

export const addTicketComment = z.object({
  body: z.string().min(1).max(5000),
  isInternal: z.boolean().default(false),
});
export type AddTicketCommentInput = z.infer<typeof addTicketComment>;
