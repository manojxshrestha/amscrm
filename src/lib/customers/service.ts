import "server-only";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { NotFoundError, ValidationError } from "@/lib/errors";
import { isCustomerStatus } from "@/lib/customers/constants";
import type {
  AssignCustomerInput,
  ChangeCustomerStatusInput,
  CreateContactInput,
  CreateCustomerActivityInput,
  CreateCustomerInput,
  ListCustomersQuery,
  UpdateContactInput,
  UpdateCustomerInput,
} from "@/lib/customers/schemas";
import { applyScope, type ScopeActor } from "@/lib/rbac/scope";

export type CustomerActor = ScopeActor & {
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

const customerListSelect = {
  id: true,
  name: true,
  type: true,
  status: true,
  email: true,
  phone: true,
  industry: true,
  archivedAt: true,
  createdAt: true,
  updatedAt: true,
  assignedTo: { select: userSelect },
  _count: { select: { contacts: true, leads: true } },
} as const;

export type CustomerListItem = Prisma.CustomerGetPayload<{
  select: typeof customerListSelect;
}>;

function addressInput(
  input: CreateCustomerInput["billing"],
  prefix: "billing" | "delivery",
): Partial<Record<string, string | null>> {
  if (!input) return {};
  return {
    [`${prefix}AddressLine1`]: input.addressLine1 ?? null,
    [`${prefix}AddressLine2`]: input.addressLine2 ?? null,
    [`${prefix}City`]: input.city ?? null,
    [`${prefix}PostalCode`]: input.postalCode ?? null,
    [`${prefix}Country`]: input.country ?? null,
  };
}

export async function listCustomers(
  query: ListCustomersQuery,
  scope?: ScopeActor,
): Promise<Paged<CustomerListItem>> {
  const baseWhere: Prisma.CustomerWhereInput = {
    deletedAt: null,
    ...(query.includeArchived ? {} : { archivedAt: null }),
    ...(query.status ? { status: query.status } : {}),
    ...(query.type ? { type: query.type } : {}),
    ...(query.assignedToId ? { assignedToId: query.assignedToId } : {}),
    ...(query.q
      ? {
          OR: [
            { name: { contains: query.q, mode: "insensitive" } },
            { email: { contains: query.q, mode: "insensitive" } },
            { phone: { contains: query.q, mode: "insensitive" } },
            { industry: { contains: query.q, mode: "insensitive" } },
          ],
        }
      : {}),
  };
  const where = applyScope(baseWhere, scope, "customers");

  const [total, items] = await Promise.all([
    prisma.customer.count({ where }),
    prisma.customer.findMany({
      where,
      select: customerListSelect,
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

export async function getCustomer(id: string, scope?: ScopeActor) {
  const customer = await prisma.customer.findFirst({
    where: applyScope({ id, deletedAt: null }, scope, "customers"),
    include: {
      assignedTo: { select: userSelect },
      createdBy: { select: userSelect },
      contacts: { orderBy: [{ isPrimary: "desc" }, { createdAt: "asc" }] },
      activities: {
        orderBy: { createdAt: "desc" },
        include: { user: { select: userSelect } },
        take: 100,
      },
      leads: {
        where: { deletedAt: null },
        orderBy: { createdAt: "desc" },
        select: { id: true, title: true, status: true, priority: true, createdAt: true },
        take: 50,
      },
    },
  });

  if (!customer) {
    throw new NotFoundError("Customer not found");
  }
  return customer;
}

export async function createCustomer(input: CreateCustomerInput, actor: CustomerActor) {
  return prisma.customer.create({
    data: {
      name: input.name,
      type: input.type,
      status: input.status,
      email: input.email || null,
      phone: input.phone ?? null,
      website: input.website ?? null,
      taxId: input.taxId ?? null,
      industry: input.industry ?? null,
      notes: input.notes ?? null,
      assignedToId: input.assignedToId ?? null,
      createdById: actor.id,
      ...addressInput(input.billing, "billing"),
      ...addressInput(input.delivery, "delivery"),
      activities: {
        create: {
          type: "created",
          title: "Customer created",
          description: `Created with status ${input.status}`,
          userId: actor.id,
        },
      },
    },
    include: {
      assignedTo: { select: userSelect },
      contacts: true,
      activities: { orderBy: { createdAt: "desc" }, take: 20 },
    },
  });
}

export async function updateCustomer(id: string, input: UpdateCustomerInput, actor: CustomerActor) {
  await getCustomer(id, actor);

  const data: Prisma.CustomerUpdateInput = {};
  if (input.name !== undefined) data.name = input.name;
  if (input.type !== undefined) data.type = input.type;
  if (input.status !== undefined) data.status = input.status;
  if (input.email !== undefined) data.email = input.email || null;
  if (input.phone !== undefined) data.phone = input.phone;
  if (input.website !== undefined) data.website = input.website;
  if (input.taxId !== undefined) data.taxId = input.taxId;
  if (input.industry !== undefined) data.industry = input.industry;
  if (input.notes !== undefined) data.notes = input.notes;
  if (input.assignedToId !== undefined) {
    data.assignedTo = input.assignedToId
      ? { connect: { id: input.assignedToId } }
      : { disconnect: true };
  }
  if (input.billing !== undefined) {
    Object.assign(data, addressInput(input.billing, "billing"));
  }
  if (input.delivery !== undefined) {
    Object.assign(data, addressInput(input.delivery, "delivery"));
  }
  if (input.archived !== undefined) {
    data.archivedAt = input.archived ? new Date() : null;
  }

  if (Object.keys(data).length === 0) {
    return getCustomer(id, actor);
  }

  return prisma.customer.update({
    where: { id },
    data,
    include: {
      assignedTo: { select: userSelect },
      contacts: true,
      activities: { orderBy: { createdAt: "desc" }, take: 20 },
    },
  });
}

export async function changeCustomerStatus(
  id: string,
  input: ChangeCustomerStatusInput,
  actor: CustomerActor,
) {
  const customer = await getCustomer(id, actor);
  if (!isCustomerStatus(input.status)) {
    throw new ValidationError("Invalid status");
  }

  const previous = customer.status;

  return prisma.customer.update({
    where: { id },
    data: {
      status: input.status,
      activities: {
        create: {
          type: "status_change",
          title: "Status changed",
          description: `${previous} → ${input.status}`,
          metadata: { from: previous, to: input.status, notes: input.notes ?? null },
          userId: actor.id,
        },
      },
    },
    include: {
      assignedTo: { select: userSelect },
      contacts: true,
      activities: { orderBy: { createdAt: "desc" }, take: 20 },
    },
  });
}

export async function assignCustomer(id: string, input: AssignCustomerInput, actor: CustomerActor) {
  const customer = await getCustomer(id, actor);

  if (input.assignedToId) {
    const assignee = await prisma.user.findFirst({
      where: { id: input.assignedToId, isActive: true },
      select: userSelect,
    });
    if (!assignee) {
      throw new ValidationError("Assignee not found or inactive");
    }
  }

  const previousName = customer.assignedTo?.name ?? customer.assignedTo?.email ?? "Unassigned";

  return prisma.customer.update({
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
      contacts: true,
      activities: { orderBy: { createdAt: "desc" }, take: 20 },
    },
  });
}

export async function addCustomerActivity(
  id: string,
  input: CreateCustomerActivityInput,
  actor: CustomerActor,
) {
  await getCustomer(id, actor);
  return prisma.customerActivity.create({
    data: {
      customerId: id,
      type: input.type,
      title: input.title,
      description: input.description || null,
      userId: actor.id,
    },
    include: { user: { select: userSelect } },
  });
}

export async function listCustomerActivities(id: string, scope?: ScopeActor) {
  await getCustomer(id, scope);
  return prisma.customerActivity.findMany({
    where: { customerId: id },
    orderBy: { createdAt: "desc" },
    include: { user: { select: userSelect } },
    take: 200,
  });
}

export async function createContact(customerId: string, input: CreateContactInput, scope?: ScopeActor) {
  await getCustomer(customerId, scope);

  return prisma.$transaction(async (tx) => {
    if (input.isPrimary) {
      await tx.contact.updateMany({
        where: { customerId, isPrimary: true },
        data: { isPrimary: false },
      });
    }

    return tx.contact.create({
      data: {
        customerId,
        firstName: input.firstName,
        lastName: input.lastName || null,
        email: input.email || null,
        phone: input.phone ?? null,
        role: input.role ?? null,
        isPrimary: input.isPrimary,
        notes: input.notes ?? null,
      },
    });
  });
}

export async function updateContact(
  contactId: string,
  input: UpdateContactInput,
  scope?: ScopeActor,
) {
  const existing = await prisma.contact.findFirst({ where: { id: contactId } });
  if (!existing) {
    throw new NotFoundError("Contact not found");
  }
  await getCustomer(existing.customerId, scope);

  return prisma.$transaction(async (tx) => {
    if (input.isPrimary === true) {
      await tx.contact.updateMany({
        where: { customerId: existing.customerId, isPrimary: true, id: { not: contactId } },
        data: { isPrimary: false },
      });
    }

    const data: Prisma.ContactUpdateInput = {};
    if (input.firstName !== undefined) data.firstName = input.firstName;
    if (input.lastName !== undefined) data.lastName = input.lastName || null;
    if (input.email !== undefined) data.email = input.email || null;
    if (input.phone !== undefined) data.phone = input.phone;
    if (input.role !== undefined) data.role = input.role;
    if (input.isPrimary !== undefined) data.isPrimary = input.isPrimary;
    if (input.notes !== undefined) data.notes = input.notes;

    if (Object.keys(data).length === 0) {
      return tx.contact.findUniqueOrThrow({ where: { id: contactId } });
    }

    return tx.contact.update({ where: { id: contactId }, data });
  });
}

export async function deleteContact(contactId: string, scope?: ScopeActor) {
  const existing = await prisma.contact.findFirst({ where: { id: contactId } });
  if (!existing) {
    throw new NotFoundError("Contact not found");
  }
  await getCustomer(existing.customerId, scope);
  await prisma.contact.delete({ where: { id: contactId } });
}

export async function countActiveCustomers(scope?: ScopeActor): Promise<number> {
  const baseWhere: Prisma.CustomerWhereInput = {
    deletedAt: null,
    archivedAt: null,
    status: "active",
  };
  return prisma.customer.count({
    where: applyScope(baseWhere, scope, "customers"),
  });
}
