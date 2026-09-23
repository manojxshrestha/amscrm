import "server-only";
import { Prisma } from "@prisma/client";

import { prisma } from "@/lib/prisma";
import { NotFoundError, ValidationError } from "@/lib/errors";
import { canTransitionTask, isTaskStatus } from "@/lib/tasks/constants";
import type {
  AddTaskCommentInput,
  ChangeTaskStatusInput,
  CreateTaskInput,
  ListTasksQuery,
  UpdateTaskInput,
} from "@/lib/tasks/schemas";
import { notify } from "@/lib/notifications/service";
import { applyScope, type ScopeActor } from "@/lib/rbac/scope";

export type TaskActor = ScopeActor & { id: string };

export type Paged<T> = {
  items: T[];
  total: number;
  page: number;
  limit: number;
  pageCount: number;
};

const userSelect = { id: true, name: true, email: true } as const;

const taskListSelect = {
  id: true,
  title: true,
  status: true,
  priority: true,
  dueDate: true,
  completedAt: true,
  createdAt: true,
  updatedAt: true,
  assignedTo: { select: userSelect },
  lead: { select: { id: true, title: true } },
  customer: { select: { id: true, name: true } },
  quote: { select: { id: true, quoteNumber: true } },
  order: { select: { id: true, orderNumber: true } },
  ticket: { select: { id: true, ticketNumber: true, subject: true } },
} as const;

export type TaskListItem = Prisma.TaskGetPayload<{ select: typeof taskListSelect }>;

const taskDetailInclude = {
  assignedTo: { select: userSelect },
  createdBy: { select: userSelect },
  lead: { select: { id: true, title: true, status: true } },
  customer: { select: { id: true, name: true } },
  quote: { select: { id: true, quoteNumber: true, status: true } },
  order: { select: { id: true, orderNumber: true, status: true } },
  ticket: { select: { id: true, ticketNumber: true, subject: true, status: true } },
  comments: {
    orderBy: { createdAt: "desc" as const },
    include: { user: { select: userSelect } },
  },
};

export type TaskDetail = Prisma.TaskGetPayload<{ include: typeof taskDetailInclude }>;

async function assertUserActive(userId: string): Promise<void> {
  const user = await prisma.user.findFirst({
    where: { id: userId, isActive: true },
    select: { id: true },
  });
  if (!user) throw new ValidationError("Assignee not found or inactive");
}

async function assertRelated(
  input: { leadId?: string; customerId?: string; quoteId?: string; orderId?: string; ticketId?: string },
): Promise<void> {
  if (input.leadId) {
    const lead = await prisma.lead.findFirst({ where: { id: input.leadId, deletedAt: null }, select: { id: true } });
    if (!lead) throw new ValidationError("Related lead not found");
  }
  if (input.customerId) {
    const c = await prisma.customer.findFirst({ where: { id: input.customerId, deletedAt: null }, select: { id: true } });
    if (!c) throw new ValidationError("Related customer not found");
  }
  if (input.quoteId) {
    const q = await prisma.quote.findFirst({ where: { id: input.quoteId, deletedAt: null }, select: { id: true } });
    if (!q) throw new ValidationError("Related quotation not found");
  }
  if (input.orderId) {
    const o = await prisma.order.findFirst({ where: { id: input.orderId, deletedAt: null }, select: { id: true } });
    if (!o) throw new ValidationError("Related order not found");
  }
  if (input.ticketId) {
    const t = await prisma.ticket.findFirst({ where: { id: input.ticketId, deletedAt: null }, select: { id: true } });
    if (!t) throw new ValidationError("Related ticket not found");
  }
}

/* ---------- list / get ---------- */

export async function listTasks(
  query: ListTasksQuery,
  scope?: ScopeActor,
): Promise<Paged<TaskListItem>> {
  const { page, pageSize, q, status, priority, assignedToId, leadId, customerId, quoteId, orderId, ticketId, dueBefore, sort, dir } = query;

  const baseWhere: Prisma.TaskWhereInput = {
    deletedAt: null,
    ...(status && { status }),
    ...(priority && { priority }),
    ...(assignedToId && { assignedToId }),
    ...(leadId && { leadId }),
    ...(customerId && { customerId }),
    ...(quoteId && { quoteId }),
    ...(orderId && { orderId }),
    ...(ticketId && { ticketId }),
    ...(dueBefore && { dueDate: { lte: dueBefore } }),
    ...(q && { title: { contains: q, mode: "insensitive" as const } }),
  };
  const where = applyScope(baseWhere, scope, "tasks");

  const [total, items] = await Promise.all([
    prisma.task.count({ where }),
    prisma.task.findMany({
      where,
      select: taskListSelect,
      orderBy: { [sort]: dir },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
  ]);

  return { items, total, page, limit: pageSize, pageCount: Math.ceil(total / pageSize) };
}

export async function getTask(id: string, scope?: ScopeActor): Promise<TaskDetail> {
  const task = await prisma.task.findFirst({
    where: applyScope({ id, deletedAt: null }, scope, "tasks"),
    include: taskDetailInclude,
  });
  if (!task) throw new NotFoundError("Task not found");
  return task;
}

/* ---------- create / update / delete ---------- */

export async function createTask(input: CreateTaskInput, actor: TaskActor): Promise<TaskDetail> {
  if (input.assignedToId) await assertUserActive(input.assignedToId);
  await assertRelated(input);

  const task = await prisma.task.create({
    data: {
      title: input.title,
      description: input.description,
      status: input.status,
      priority: input.priority,
      dueDate: input.dueDate,
      assignedToId: input.assignedToId,
      createdById: actor.id,
      leadId: input.leadId,
      customerId: input.customerId,
      quoteId: input.quoteId,
      orderId: input.orderId,
      ticketId: input.ticketId,
      completedAt: input.status === "completed" ? new Date() : null,
    },
    include: taskDetailInclude,
  });

  if (task.assignedToId && task.assignedToId !== actor.id) {
    await notify({
      userId: task.assignedToId,
      type: "task.assigned",
      title: `Task assigned: ${task.title}`,
      body: task.dueDate ? `Due ${task.dueDate.toISOString().slice(0, 10)}` : undefined,
      link: `/tasks/${task.id}`,
      entityType: "task",
      entityId: task.id,
    });
  }

  return task;
}

export async function updateTask(
  id: string,
  input: UpdateTaskInput,
  scope?: ScopeActor,
): Promise<TaskDetail> {
  const existing = await getTask(id, scope);
  if (input.assignedToId) await assertUserActive(input.assignedToId);

  return prisma.task.update({
    where: { id: existing.id },
    data: {
      ...(input.title !== undefined && { title: input.title }),
      ...(input.description !== undefined && { description: input.description }),
      ...(input.priority !== undefined && { priority: input.priority }),
      ...(input.dueDate !== undefined && { dueDate: input.dueDate }),
      ...(input.assignedToId !== undefined && { assignedToId: input.assignedToId }),
    },
    include: taskDetailInclude,
  });
}

export async function deleteTask(id: string, scope?: ScopeActor): Promise<void> {
  const existing = await getTask(id, scope);
  await prisma.task.update({ where: { id: existing.id }, data: { deletedAt: new Date() } });
}

/* ---------- status ---------- */

export async function changeTaskStatus(
  id: string,
  input: ChangeTaskStatusInput,
  actor: TaskActor,
): Promise<TaskDetail> {
  const existing = await getTask(id, actor);
  if (!isTaskStatus(existing.status)) {
    throw new ValidationError("Task has an unknown current status");
  }
  if (existing.status === input.status) return existing;
  if (!canTransitionTask(existing.status, input.status)) {
    throw new ValidationError(`Cannot change task status from "${existing.status}" to "${input.status}"`);
  }

  return prisma.task.update({
    where: { id: existing.id },
    data: {
      status: input.status,
      completedAt: input.status === "completed" ? new Date() : null,
      ...(input.note && {
        comments: { create: { body: `Status → ${input.status}: ${input.note}`, userId: actor.id } },
      }),
    },
    include: taskDetailInclude,
  });
}

/* ---------- comments ---------- */

export async function addTaskComment(
  id: string,
  input: AddTaskCommentInput,
  actor: TaskActor,
): Promise<TaskDetail> {
  const existing = await getTask(id, actor);
  await prisma.taskComment.create({
    data: { taskId: existing.id, body: input.body, userId: actor.id },
  });
  return getTask(id, actor);
}

export async function deleteTaskComment(taskId: string, commentId: string, actor: TaskActor): Promise<void> {
  const task = await getTask(taskId, actor);
  const comment = await prisma.taskComment.findFirst({ where: { id: commentId, taskId: task.id } });
  if (!comment) throw new NotFoundError("Comment not found");
  if (comment.userId !== actor.id) throw new ValidationError("You can only delete your own comments");
  await prisma.taskComment.delete({ where: { id: comment.id } });
}

/* ---------- counts (dashboard) ---------- */

export async function countOpenTasks(scope?: ScopeActor): Promise<number> {
  const baseWhere: Prisma.TaskWhereInput = {
    deletedAt: null,
    status: { notIn: ["completed", "cancelled"] },
  };
  return prisma.task.count({ where: applyScope(baseWhere, scope, "tasks") });
}

export async function countPendingTasks(scope?: ScopeActor): Promise<number> {
  const baseWhere: Prisma.TaskWhereInput = {
    deletedAt: null,
    status: "todo",
  };
  return prisma.task.count({ where: applyScope(baseWhere, scope, "tasks") });
}
