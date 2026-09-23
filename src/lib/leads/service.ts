import "server-only";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { NotFoundError, ValidationError } from "@/lib/errors";
import {
  OPEN_LEAD_STATUSES,
  isOpenLeadStatus,
  isLeadStatus,
} from "@/lib/leads/constants";
import type {
  AssignLeadInput,
  ChangeStatusInput,
  CreateActivityInput,
  CreateFollowUpInput,
  CreateLeadInput,
  ListLeadsQuery,
  UpdateFollowUpInput,
  UpdateLeadInput,
} from "@/lib/leads/schemas";
import { notify } from "@/lib/notifications/service";
import { recordAudit } from "@/lib/audit/service";
import { applyScope, canViewAll, type ScopeActor } from "@/lib/rbac/scope";

export type LeadActor = ScopeActor & {
  id: string;
};

export type Paged<T> = {
  items: T[];
  total: number;
  page: number;
  limit: number;
  pageCount: number;
};

const userSelect = {
  id: true,
  name: true,
  email: true,
} as const;

const leadListSelect = {
  id: true,
  title: true,
  status: true,
  source: true,
  priority: true,
  contactName: true,
  email: true,
  phone: true,
  company: true,
  followUpAt: true,
  archivedAt: true,
  createdAt: true,
  updatedAt: true,
  assignedTo: { select: userSelect },
  owner: { select: userSelect },
} as const;

export type LeadListItem = Prisma.LeadGetPayload<{ select: typeof leadListSelect }>;

export async function listLeads(
  query: ListLeadsQuery,
  scope?: ScopeActor,
): Promise<Paged<LeadListItem>> {
  const baseWhere: Prisma.LeadWhereInput = {
    deletedAt: null,
    ...(query.includeArchived ? {} : { archivedAt: null }),
    ...(query.status ? { status: query.status } : {}),
    ...(query.priority ? { priority: query.priority } : {}),
    ...(query.assignedToId ? { assignedToId: query.assignedToId } : {}),
    ...(query.q
      ? {
          OR: [
            { title: { contains: query.q, mode: "insensitive" } },
            { contactName: { contains: query.q, mode: "insensitive" } },
            { email: { contains: query.q, mode: "insensitive" } },
            { phone: { contains: query.q, mode: "insensitive" } },
            { company: { contains: query.q, mode: "insensitive" } },
          ],
        }
      : {}),
  };
  const where = applyScope(baseWhere, scope, "leads");

  const [total, items] = await Promise.all([
    prisma.lead.count({ where }),
    prisma.lead.findMany({
      where,
      select: leadListSelect,
      orderBy: { [query.sort]: query.order },
      skip: (query.page - 1) * query.limit,
      take: query.limit,
    }),
  ]);

  return {
    items,
    total,
    page: query.page,
    limit: query.limit,
    pageCount: Math.max(1, Math.ceil(total / query.limit)),
  };
}

export async function getLead(id: string, scope?: ScopeActor) {
  const lead = await prisma.lead.findFirst({
    where: applyScope({ id, deletedAt: null }, scope, "leads"),
    include: {
      assignedTo: { select: userSelect },
      owner: { select: userSelect },
      createdBy: { select: userSelect },
      activities: {
        orderBy: { createdAt: "desc" },
        include: { user: { select: userSelect } },
        take: 100,
      },
      followUps: {
        orderBy: { dueDate: "asc" },
        include: {
          assignedTo: { select: userSelect },
        },
      },
    },
  });

  if (!lead) {
    throw new NotFoundError("Lead not found");
  }
  return lead;
}

export async function createLead(input: CreateLeadInput, actor: LeadActor) {
  const lead = await prisma.lead.create({
    data: {
      title: input.title,
      status: input.status,
      source: input.source ?? null,
      priority: input.priority,
      contactName: input.contactName ?? null,
      email: input.email || null,
      phone: input.phone ?? null,
      company: input.company ?? null,
      requirementNotes: input.requirementNotes ?? null,
      notes: input.notes ?? null,
      assignedToId: input.assignedToId ?? null,
      ownerId: input.assignedToId ?? actor.id,
      createdById: actor.id,
      followUpAt: input.followUpAt ? new Date(input.followUpAt) : null,
      activities: {
        create: {
          type: "created",
          title: "Lead created",
          description: `Created with status ${input.status}`,
          userId: actor.id,
        },
      },
    },
    include: {
      assignedTo: { select: userSelect },
      activities: { orderBy: { createdAt: "desc" }, take: 20 },
    },
  });
  return lead;
}

export async function updateLead(id: string, input: UpdateLeadInput, actor: LeadActor) {
  await getLead(id, actor);

  const data: Prisma.LeadUpdateInput = {};
  if (input.title !== undefined) data.title = input.title;
  if (input.source !== undefined) data.source = input.source;
  if (input.priority !== undefined) data.priority = input.priority;
  if (input.contactName !== undefined) data.contactName = input.contactName;
  if (input.email !== undefined) data.email = input.email || null;
  if (input.phone !== undefined) data.phone = input.phone;
  if (input.company !== undefined) data.company = input.company;
  if (input.requirementNotes !== undefined) data.requirementNotes = input.requirementNotes;
  if (input.notes !== undefined) data.notes = input.notes;
  if (input.assignedToId !== undefined) {
    data.assignedTo = input.assignedToId
      ? { connect: { id: input.assignedToId } }
      : { disconnect: true };
  }
  if (input.followUpAt !== undefined) {
    data.followUpAt = input.followUpAt ? new Date(input.followUpAt) : null;
  }
  if (input.status !== undefined && input.status !== undefined) {
    // status changes should use /status endpoint for audit trail; allow if explicitly passed
    data.status = input.status;
  }
  if (input.archived !== undefined) {
    data.archivedAt = input.archived ? new Date() : null;
  }

  if (Object.keys(data).length === 0) {
    return getLead(id, actor);
  }

  return prisma.lead.update({
    where: { id },
    data,
    include: {
      assignedTo: { select: userSelect },
      activities: { orderBy: { createdAt: "desc" }, take: 20 },
    },
  });
}

export async function changeLeadStatus(
  id: string,
  input: ChangeStatusInput,
  actor: LeadActor,
) {
  const lead = await getLead(id, actor);
  if (!isLeadStatus(input.status)) {
    throw new ValidationError("Invalid status");
  }

  const previous = lead.status;
  const isLost = input.status === "lost";

  const updated = await prisma.lead.update({
    where: { id },
    data: {
      status: input.status,
      lostReason: isLost ? input.reason || lead.lostReason : null,
      lostAt: isLost ? new Date() : null,
      lostNotes: isLost ? input.notes || lead.lostNotes : lead.lostNotes,
      activities: {
        create: {
          type: "status_change",
          title: "Status changed",
          description: `${previous} → ${input.status}`,
          metadata: { from: previous, to: input.status, reason: input.reason ?? null },
          userId: actor.id,
        },
      },
    },
    include: {
      assignedTo: { select: userSelect },
      activities: { orderBy: { createdAt: "desc" }, take: 20 },
    },
  });

  await recordAudit({
    userId: actor.id,
    action: "lead.status_change",
    entityType: "lead",
    entityId: id,
    before: { status: previous },
    after: { status: input.status, reason: input.reason ?? null },
  });

  return updated;
}

export async function assignLead(id: string, input: AssignLeadInput, actor: LeadActor) {
  const lead = await getLead(id, actor);

  if (input.assignedToId) {
    const assignee = await prisma.user.findFirst({
      where: { id: input.assignedToId, isActive: true },
      select: userSelect,
    });
    if (!assignee) {
      throw new ValidationError("Assignee not found or inactive");
    }
  }

  const previousName = lead.assignedTo?.name ?? lead.assignedTo?.email ?? "Unassigned";

  const updated = await prisma.lead.update({
    where: { id },
    data: {
      assignedToId: input.assignedToId,
      activities: {
        create: {
          type: "assignment",
          title: "Assignment changed",
          description: `${previousName} → ${input.assignedToId ? "new assignee" : "Unassigned"}`,
          metadata: { to: input.assignedToId },
          userId: actor.id,
        },
      },
    },
    include: {
      assignedTo: { select: userSelect },
      activities: { orderBy: { createdAt: "desc" }, take: 20 },
    },
  });

  if (input.assignedToId && input.assignedToId !== actor.id) {
    await notify({
      userId: input.assignedToId,
      type: "lead.assigned",
      title: `Lead assigned: ${updated.title}`,
      link: `/leads/${updated.id}`,
      entityType: "lead",
      entityId: updated.id,
    });
  }

  await recordAudit({
    userId: actor.id,
    action: "lead.assigned",
    entityType: "lead",
    entityId: id,
    before: { assignedTo: lead.assignedToId },
    after: { assignedTo: input.assignedToId ?? null },
  });

  return updated;
}

export async function addLeadActivity(id: string, input: CreateActivityInput, actor: LeadActor) {
  await getLead(id, actor);
  return prisma.leadActivity.create({
    data: {
      leadId: id,
      type: input.type,
      title: input.title,
      description: input.description || null,
      userId: actor.id,
    },
    include: { user: { select: userSelect } },
  });
}

export async function listLeadActivities(id: string, scope?: ScopeActor) {
  await getLead(id, scope);
  return prisma.leadActivity.findMany({
    where: { leadId: id },
    orderBy: { createdAt: "desc" },
    include: { user: { select: userSelect } },
    take: 200,
  });
}

export async function listFollowUps(
  options: {
    status?: string;
    assignedToId?: string;
    dueOnOrBefore?: Date;
    leadId?: string;
    limit?: number;
  },
  scope?: ScopeActor,
) {
  const baseWhere: Prisma.FollowUpWhereInput = {
    ...(options.status ? { status: options.status } : {}),
    ...(options.assignedToId ? { assignedToId: options.assignedToId } : {}),
    ...(options.leadId ? { leadId: options.leadId } : {}),
    ...(options.dueOnOrBefore
      ? { dueDate: { lte: options.dueOnOrBefore } }
      : {}),
  };

  let where: Prisma.FollowUpWhereInput = baseWhere;
  if (scope && !canViewAll(scope, "leads")) {
    where = {
      AND: [
        baseWhere,
        {
          OR: [
            { assignedToId: scope.id },
            { createdById: scope.id },
            {
              lead: {
                OR: [
                  { assignedToId: scope.id },
                  { ownerId: scope.id },
                  { createdById: scope.id },
                ],
              },
            },
          ],
        },
      ],
    };
  }

  return prisma.followUp.findMany({
    where,
    orderBy: [{ dueDate: "asc" }, { dueTime: "asc" }],
    take: options.limit ?? 50,
    include: {
      assignedTo: { select: userSelect },
      lead: { select: { id: true, title: true, status: true } },
    },
  });
}

export async function createFollowUp(input: CreateFollowUpInput, actor: LeadActor) {
  if (input.leadId) {
    await getLead(input.leadId, actor);
  }

  return prisma.followUp.create({
    data: {
      type: input.type,
      title: input.title,
      notes: input.notes ?? null,
      dueDate: new Date(input.dueDate),
      dueTime: input.dueTime ?? null,
      leadId: input.leadId ?? null,
      assignedToId: input.assignedToId ?? actor.id,
      createdById: actor.id,
    },
    include: {
      assignedTo: { select: userSelect },
      lead: { select: { id: true, title: true } },
    },
  });
}

export async function updateFollowUp(
  id: string,
  input: UpdateFollowUpInput,
  actor: LeadActor,
) {
  const existing = await prisma.followUp.findFirst({ where: { id } });
  if (!existing) {
    throw new NotFoundError("Follow-up not found");
  }

  if (!canViewAll(actor, "leads")) {
    const isMine =
      existing.assignedToId === actor.id || existing.createdById === actor.id;
    if (!isMine && existing.leadId) {
      await getLead(existing.leadId, actor);
    } else if (!isMine) {
      throw new NotFoundError("Follow-up not found");
    }
  }

  const data: Prisma.FollowUpUpdateInput = {};
  if (input.title !== undefined) data.title = input.title;
  if (input.notes !== undefined) data.notes = input.notes;
  if (input.dueDate !== undefined) data.dueDate = new Date(input.dueDate);
  if (input.dueTime !== undefined) data.dueTime = input.dueTime;
  if (input.status !== undefined) {
    data.status = input.status;
    if (input.status === "completed") data.completedAt = new Date();
    if (input.status === "pending") data.completedAt = null;
  }
  if (input.assignedToId !== undefined) {
    data.assignedTo = input.assignedToId
      ? { connect: { id: input.assignedToId } }
      : { disconnect: true };
  }

  return prisma.followUp.update({
    where: { id },
    data,
    include: {
      assignedTo: { select: userSelect },
      lead: { select: { id: true, title: true } },
    },
  });
}

export async function countOpenLeads(scope?: ScopeActor): Promise<number> {
  const baseWhere: Prisma.LeadWhereInput = {
    deletedAt: null,
    archivedAt: null,
    status: { in: OPEN_LEAD_STATUSES },
  };
  return prisma.lead.count({ where: applyScope(baseWhere, scope, "leads") });
}

export async function countFollowUpsDueToday(now = new Date(), scope?: ScopeActor): Promise<number> {
  const startOfDay = new Date(now);
  startOfDay.setHours(0, 0, 0, 0);
  const endOfDay = new Date(now);
  endOfDay.setHours(23, 59, 59, 999);

  const baseWhere: Prisma.FollowUpWhereInput = {
    status: "pending",
    dueDate: { gte: startOfDay, lte: endOfDay },
  };

  let where: Prisma.FollowUpWhereInput = baseWhere;
  if (scope && !canViewAll(scope, "leads")) {
    where = {
      AND: [
        baseWhere,
        {
          OR: [
            { assignedToId: scope.id },
            { createdById: scope.id },
            {
              lead: {
                OR: [
                  { assignedToId: scope.id },
                  { ownerId: scope.id },
                  { createdById: scope.id },
                ],
              },
            },
          ],
        },
      ],
    };
  }

  return prisma.followUp.count({ where });
}

/** Pending follow-ups with dueDate strictly before the start of the given day. */
export async function countFollowUpsOverdue(
  now = new Date(),
  scope?: ScopeActor,
): Promise<number> {
  const startOfDay = new Date(now);
  startOfDay.setHours(0, 0, 0, 0);

  const baseWhere: Prisma.FollowUpWhereInput = {
    status: "pending",
    dueDate: { lt: startOfDay },
  };

  let where: Prisma.FollowUpWhereInput = baseWhere;
  if (scope && !canViewAll(scope, "leads")) {
    where = {
      AND: [
        baseWhere,
        {
          OR: [
            { assignedToId: scope.id },
            { createdById: scope.id },
            {
              lead: {
                OR: [
                  { assignedToId: scope.id },
                  { ownerId: scope.id },
                  { createdById: scope.id },
                ],
              },
            },
          ],
        },
      ],
    };
  }

  return prisma.followUp.count({ where });
}

export async function getPipelineBoard(limitPerColumn = 20, scope?: ScopeActor) {
  const statuses = OPEN_LEAD_STATUSES;
  const groups = await Promise.all(
    statuses.map(async (status) => ({
      status,
      leads: await prisma.lead.findMany({
        where: applyScope(
          { status, deletedAt: null, archivedAt: null },
          scope,
          "leads",
        ),
        select: {
          id: true,
          title: true,
          status: true,
          priority: true,
          company: true,
          contactName: true,
          followUpAt: true,
          assignedTo: { select: userSelect },
          updatedAt: true,
        },
        orderBy: { updatedAt: "desc" },
        take: limitPerColumn,
      }),
    })),
  );
  return groups;
}

export { isOpenLeadStatus };
