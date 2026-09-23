import "server-only";
import { Prisma } from "@prisma/client";

import { prisma } from "@/lib/prisma";
import { NotFoundError, ValidationError } from "@/lib/errors";
import { canTransitionTicket, isTicketStatus } from "@/lib/tickets/constants";
import type {
  AddTicketCommentInput,
  ChangeTicketStatusInput,
  CreateTicketInput,
  ListTicketsQuery,
  UpdateTicketInput,
} from "@/lib/tickets/schemas";
import { notify } from "@/lib/notifications/service";
import { applyScope, type ScopeActor } from "@/lib/rbac/scope";

export type TicketActor = ScopeActor & { id: string };

export type Paged<T> = {
  items: T[];
  total: number;
  page: number;
  limit: number;
  pageCount: number;
};

const userSelect = { id: true, name: true, email: true } as const;

const ticketListSelect = {
  id: true,
  ticketNumber: true,
  subject: true,
  status: true,
  priority: true,
  source: true,
  resolvedAt: true,
  closedAt: true,
  createdAt: true,
  updatedAt: true,
  assignedTo: { select: userSelect },
  customer: { select: { id: true, name: true } },
  order: { select: { id: true, orderNumber: true } },
  _count: { select: { comments: true, tasks: true } },
} as const;

export type TicketListItem = Prisma.TicketGetPayload<{ select: typeof ticketListSelect }>;

const ticketDetailInclude = {
  assignedTo: { select: userSelect },
  createdBy: { select: userSelect },
  customer: { select: { id: true, name: true, type: true } },
  contact: { select: { id: true, firstName: true, lastName: true, email: true } },
  lead: { select: { id: true, title: true, status: true } },
  quote: { select: { id: true, quoteNumber: true, status: true } },
  order: { select: { id: true, orderNumber: true, status: true } },
  comments: {
    orderBy: { createdAt: "desc" as const },
    include: { user: { select: userSelect } },
  },
  tasks: {
    where: { deletedAt: null },
    orderBy: { createdAt: "desc" as const },
    select: { id: true, title: true, status: true, priority: true, dueDate: true },
  },
};

export type TicketDetail = Prisma.TicketGetPayload<{ include: typeof ticketDetailInclude }>;

async function nextTicketNumber(): Promise<string> {
  const year = new Date().getFullYear();
  const prefix = `TK-${year}-`;
  const last = await prisma.ticket.findFirst({
    where: { ticketNumber: { startsWith: prefix } },
    orderBy: { ticketNumber: "desc" },
    select: { ticketNumber: true },
  });
  let sequence = 1;
  if (last) {
    const n = Number.parseInt(last.ticketNumber.slice(prefix.length), 10);
    if (Number.isFinite(n)) sequence = n + 1;
  }
  return `${prefix}${String(sequence).padStart(4, "0")}`;
}

async function assertUserActive(userId: string): Promise<void> {
  const user = await prisma.user.findFirst({
    where: { id: userId, isActive: true },
    select: { id: true },
  });
  if (!user) throw new ValidationError("Assignee not found or inactive");
}

async function assertRelated(
  input: { customerId?: string; contactId?: string; leadId?: string; quoteId?: string; orderId?: string },
): Promise<void> {
  if (input.customerId) {
    const c = await prisma.customer.findFirst({ where: { id: input.customerId, deletedAt: null }, select: { id: true } });
    if (!c) throw new ValidationError("Related customer not found");
  }
  if (input.contactId) {
    const ct = await prisma.contact.findUnique({ where: { id: input.contactId }, select: { id: true } });
    if (!ct) throw new ValidationError("Related contact not found");
  }
  if (input.leadId) {
    const l = await prisma.lead.findFirst({ where: { id: input.leadId, deletedAt: null }, select: { id: true } });
    if (!l) throw new ValidationError("Related lead not found");
  }
  if (input.quoteId) {
    const q = await prisma.quote.findFirst({ where: { id: input.quoteId, deletedAt: null }, select: { id: true } });
    if (!q) throw new ValidationError("Related quotation not found");
  }
  if (input.orderId) {
    const o = await prisma.order.findFirst({ where: { id: input.orderId, deletedAt: null }, select: { id: true } });
    if (!o) throw new ValidationError("Related order not found");
  }
}

/* ---------- list / get ---------- */

export async function listTickets(
  query: ListTicketsQuery,
  scope?: ScopeActor,
): Promise<Paged<TicketListItem>> {
  const { page, pageSize, q, status, priority, source, assignedToId, customerId, orderId, sort, dir } = query;

  const baseWhere: Prisma.TicketWhereInput = {
    deletedAt: null,
    ...(status && { status }),
    ...(priority && { priority }),
    ...(source && { source }),
    ...(assignedToId && { assignedToId }),
    ...(customerId && { customerId }),
    ...(orderId && { orderId }),
    ...(q && {
      OR: [
        { subject: { contains: q, mode: "insensitive" } },
        { ticketNumber: { contains: q, mode: "insensitive" } },
      ],
    }),
  };
  const where = applyScope(baseWhere, scope, "tickets");

  const [total, items] = await Promise.all([
    prisma.ticket.count({ where }),
    prisma.ticket.findMany({
      where,
      select: ticketListSelect,
      orderBy: { [sort]: dir },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
  ]);

  return { items, total, page, limit: pageSize, pageCount: Math.ceil(total / pageSize) };
}

export async function getTicket(id: string, scope?: ScopeActor): Promise<TicketDetail> {
  const ticket = await prisma.ticket.findFirst({
    where: applyScope({ id, deletedAt: null }, scope, "tickets"),
    include: ticketDetailInclude,
  });
  if (!ticket) throw new NotFoundError("Ticket not found");
  return ticket;
}

/* ---------- create / update / delete ---------- */

export async function createTicket(input: CreateTicketInput, actor: TicketActor): Promise<TicketDetail> {
  if (input.assignedToId) await assertUserActive(input.assignedToId);
  await assertRelated(input);

  const ticketNumber = await nextTicketNumber();

  const ticket = await prisma.ticket.create({
    data: {
      ticketNumber,
      subject: input.subject,
      description: input.description,
      priority: input.priority,
      source: input.source,
      assignedToId: input.assignedToId,
      createdById: actor.id,
      customerId: input.customerId,
      contactId: input.contactId,
      leadId: input.leadId,
      quoteId: input.quoteId,
      orderId: input.orderId,
      internalNotes: input.internalNotes,
    },
    include: ticketDetailInclude,
  });

  if (ticket.assignedToId && ticket.assignedToId !== actor.id) {
    await notify({
      userId: ticket.assignedToId,
      type: "ticket.assigned",
      title: `Ticket assigned: ${ticket.ticketNumber}`,
      body: ticket.subject,
      link: `/tickets/${ticket.id}`,
      entityType: "ticket",
      entityId: ticket.id,
    });
  }

  return ticket;
}

export async function updateTicket(
  id: string,
  input: UpdateTicketInput,
  scope?: ScopeActor,
): Promise<TicketDetail> {
  const existing = await getTicket(id, scope);
  if (input.assignedToId) await assertUserActive(input.assignedToId);

  return prisma.ticket.update({
    where: { id: existing.id },
    data: {
      ...(input.subject !== undefined && { subject: input.subject }),
      ...(input.description !== undefined && { description: input.description }),
      ...(input.priority !== undefined && { priority: input.priority }),
      ...(input.assignedToId !== undefined && { assignedToId: input.assignedToId }),
      ...(input.internalNotes !== undefined && { internalNotes: input.internalNotes }),
    },
    include: ticketDetailInclude,
  });
}

export async function deleteTicket(id: string, scope?: ScopeActor): Promise<void> {
  const existing = await getTicket(id, scope);
  await prisma.ticket.update({ where: { id: existing.id }, data: { deletedAt: new Date() } });
}

/* ---------- status ---------- */

export async function changeTicketStatus(
  id: string,
  input: ChangeTicketStatusInput,
  actor: TicketActor,
): Promise<TicketDetail> {
  const existing = await getTicket(id, actor);
  if (!isTicketStatus(existing.status)) {
    throw new ValidationError("Ticket has an unknown current status");
  }
  if (existing.status === input.status) return existing;
  if (!canTransitionTicket(existing.status, input.status)) {
    throw new ValidationError(`Cannot change ticket status from "${existing.status}" to "${input.status}"`);
  }

  const now = new Date();
  const isResolved = input.status === "resolved";
  const isClosed = input.status === "closed";

  return prisma.ticket.update({
    where: { id: existing.id },
    data: {
      status: input.status,
      ...(isResolved && { resolvedAt: now, ...(input.resolution && { resolution: input.resolution }) }),
      ...(isClosed && { closedAt: now, ...(input.resolution && { resolution: input.resolution }) }),
      ...(!isResolved && !isClosed && { resolvedAt: null, closedAt: null }),
    },
    include: ticketDetailInclude,
  });
}

/* ---------- comments ---------- */

export async function addTicketComment(
  id: string,
  input: AddTicketCommentInput,
  actor: TicketActor,
): Promise<TicketDetail> {
  const existing = await getTicket(id, actor);
  await prisma.ticketComment.create({
    data: { ticketId: existing.id, body: input.body, isInternal: input.isInternal, userId: actor.id },
  });
  return getTicket(id, actor);
}

export async function deleteTicketComment(ticketId: string, commentId: string, actor: TicketActor): Promise<void> {
  const ticket = await getTicket(ticketId, actor);
  const comment = await prisma.ticketComment.findFirst({ where: { id: commentId, ticketId: ticket.id } });
  if (!comment) throw new NotFoundError("Comment not found");
  if (comment.userId !== actor.id) throw new ValidationError("You can only delete your own comments");
  await prisma.ticketComment.delete({ where: { id: comment.id } });
}

/* ---------- counts (dashboard) ---------- */

export async function countOpenTickets(scope?: ScopeActor): Promise<number> {
  const baseWhere: Prisma.TicketWhereInput = {
    deletedAt: null,
    status: { notIn: ["resolved", "closed"] },
  };
  return prisma.ticket.count({ where: applyScope(baseWhere, scope, "tickets") });
}
