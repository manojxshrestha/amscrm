import { z } from "zod";
import { TASK_PRIORITIES, TASK_STATUSES } from "./constants";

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

export const listTasksQuery = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
  q: z.string().max(200).optional(),
  status: z.enum(TASK_STATUSES).optional(),
  priority: z.enum(TASK_PRIORITIES).optional(),
  assignedToId: z.string().optional(),
  leadId: z.string().optional(),
  customerId: z.string().optional(),
  quoteId: z.string().optional(),
  orderId: z.string().optional(),
  ticketId: z.string().optional(),
  dueBefore: z.coerce.date().optional(),
  sort: z.enum(["createdAt", "updatedAt", "dueDate", "priority", "status"]).default("createdAt"),
  dir: z.enum(["asc", "desc"]).default("desc"),
});
export type ListTasksQuery = z.infer<typeof listTasksQuery>;

export const createTask = z.object({
  title: z.string().min(1).max(300),
  description: optionalText(5000),
  status: z.enum(TASK_STATUSES).default("todo"),
  priority: z.enum(TASK_PRIORITIES).default("medium"),
  dueDate: z.coerce.date().optional(),
  assignedToId: optionalId(),
  leadId: optionalId(),
  customerId: optionalId(),
  quoteId: optionalId(),
  orderId: optionalId(),
  ticketId: optionalId(),
});
export type CreateTaskInput = z.infer<typeof createTask>;

export const updateTask = z.object({
  title: z.string().min(1).max(300).optional(),
  description: optionalText(5000),
  priority: z.enum(TASK_PRIORITIES).optional(),
  dueDate: z.coerce.date().nullable().optional(),
  assignedToId: z
    .string()
    .nullable()
    .optional()
    .transform((v) => (v === "" ? null : v))
    .optional(),
});
export type UpdateTaskInput = z.infer<typeof updateTask>;

export const changeTaskStatus = z.object({
  status: z.enum(TASK_STATUSES),
  note: optionalText(1000),
});
export type ChangeTaskStatusInput = z.infer<typeof changeTaskStatus>;

export const addTaskComment = z.object({
  body: z.string().min(1).max(5000),
});
export type AddTaskCommentInput = z.infer<typeof addTaskComment>;
