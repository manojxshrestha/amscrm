import { z } from "zod";

import {
  CONVERSATION_STATUSES,
  MESSAGE_CHANNELS,
} from "@/lib/messages/constants";

function optionalId() {
  return z
    .string()
    .optional()
    .transform((v) => (v === "" || v === undefined ? undefined : v))
    .optional();
}

export const listConversationsQuery = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
  q: z.string().max(200).optional(),
  channel: z.enum(MESSAGE_CHANNELS).optional(),
  status: z.enum(CONVERSATION_STATUSES).optional(),
  leadId: optionalId(),
  customerId: optionalId(),
  sort: z.enum(["lastMessageAt", "createdAt", "unreadCount"]).default("lastMessageAt"),
  dir: z.enum(["asc", "desc"]).default("desc"),
});
export type ListConversationsQuery = z.infer<typeof listConversationsQuery>;

export const updateConversation = z.object({
  status: z.enum(CONVERSATION_STATUSES).optional(),
  /** When true, clears unreadCount (opening the thread). */
  markRead: z.boolean().optional(),
  leadId: z
    .string()
    .nullable()
    .optional()
    .transform((v) => (v === "" ? null : v))
    .optional(),
  customerId: z
    .string()
    .nullable()
    .optional()
    .transform((v) => (v === "" ? null : v))
    .optional(),
});
export type UpdateConversationInput = z.infer<typeof updateConversation>;
