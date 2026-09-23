import "server-only";
import { Prisma } from "@prisma/client";

import { prisma } from "@/lib/prisma";
import { NotFoundError, ValidationError } from "@/lib/errors";
import {
  OPEN_QUOTE_STATUSES,
  canTransitionQuoteStatus,
  formatQuoteNumber,
  isFinalQuoteStatus,
} from "@/lib/quotations/constants";
import type {
  AddQuoteItemInput,
  AssignQuoteInput,
  ChangeQuoteStatusInput,
  CreateQuoteInput,
  CreateRevisionInput,
  ListQuotesQuery,
  UpdateQuoteInput,
  UpdateQuoteItemInput,
} from "@/lib/quotations/schemas";
import { notify } from "@/lib/notifications/service";
import { recordAudit } from "@/lib/audit/service";
import { applyScope, type ScopeActor } from "@/lib/rbac/scope";

export type QuoteActor = ScopeActor & {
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

const quoteListSelect = {
  id: true,
  quoteNumber: true,
  status: true,
  version: true,
  currency: true,
  subtotal: true,
  discountTotal: true,
  taxTotal: true,
  total: true,
  validUntil: true,
  sentAt: true,
  acceptedAt: true,
  archivedAt: true,
  createdAt: true,
  updatedAt: true,
  customer: { select: { id: true, name: true, type: true } },
  contact: { select: { id: true, firstName: true, lastName: true } },
  assignedTo: { select: userSelect },
  _count: { select: { items: true } },
} as const;

export type QuoteListItem = Prisma.QuoteGetPayload<{ select: typeof quoteListSelect }>;

const quoteDetailInclude = {
  customer: { select: { id: true, name: true, type: true, email: true, phone: true } },
  contact: true,
  lead: { select: { id: true, title: true, status: true } },
  assignedTo: { select: userSelect },
  createdBy: { select: userSelect },
  items: {
    orderBy: { sortOrder: "asc" as const },
    include: { product: { select: { id: true, sku: true, name: true } } },
  },
  revisions: {
    orderBy: { version: "desc" as const },
    include: { user: { select: userSelect } },
    take: 20,
  },
  activities: {
    orderBy: { createdAt: "desc" as const },
    include: { user: { select: userSelect } },
    take: 50,
  },
};

export type QuoteDetail = Prisma.QuoteGetPayload<{ include: typeof quoteDetailInclude }>;

/* ---------- pricing helpers ---------- */

function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

export function computeLineTotal(
  quantity: number,
  unitPrice: number,
  discountPercent = 0,
): number {
  const gross = quantity * unitPrice;
  const discounted = gross * (1 - discountPercent / 100);
  return round2(discounted);
}

export function computeQuoteTotals(
  items: { quantity: number; unitPrice: number; discountPercent?: number | null }[],
  taxRatePercent: number,
): {
  subtotal: number;
  discountTotal: number;
  taxTotal: number;
  total: number;
} {
  let gross = 0;
  let net = 0;
  for (const item of items) {
    const lineGross = item.quantity * item.unitPrice;
    const lineNet = computeLineTotal(
      item.quantity,
      item.unitPrice,
      item.discountPercent ?? 0,
    );
    gross += lineGross;
    net += lineNet;
  }
  const discountTotal = round2(gross - net);
  const taxTotal = round2(net * (taxRatePercent / 100));
  const total = round2(net + taxTotal);
  return {
    subtotal: round2(net),
    discountTotal,
    taxTotal,
    total,
  };
}

/* ---------- quote number generation ---------- */

async function nextQuoteNumber(): Promise<string> {
  const year = new Date().getFullYear();
  const prefix = `Q-${year}-`;
  const last = await prisma.quote.findFirst({
    where: { quoteNumber: { startsWith: prefix } },
    orderBy: { quoteNumber: "desc" },
    select: { quoteNumber: true },
  });

  let sequence = 1;
  if (last) {
    const tail = last.quoteNumber.slice(prefix.length);
    const n = Number.parseInt(tail, 10);
    if (Number.isFinite(n)) sequence = n + 1;
  }
  return formatQuoteNumber(sequence, year);
}

/* ---------- queries ---------- */

export async function listQuotes(
  query: ListQuotesQuery,
  scope?: ScopeActor,
): Promise<Paged<QuoteListItem>> {
  const baseWhere: Prisma.QuoteWhereInput = {
    deletedAt: null,
    ...(query.includeArchived ? {} : { archivedAt: null }),
    ...(query.status ? { status: query.status } : {}),
    ...(query.filter === "open"
      ? { status: { in: OPEN_QUOTE_STATUSES } }
      : query.filter !== "all"
        ? { status: query.filter }
        : {}),
    ...(query.customerId ? { customerId: query.customerId } : {}),
    ...(query.assignedToId ? { assignedToId: query.assignedToId } : {}),
    ...(query.q
      ? {
          OR: [
            { quoteNumber: { contains: query.q, mode: "insensitive" } },
            { customer: { name: { contains: query.q, mode: "insensitive" } } },
            { notes: { contains: query.q, mode: "insensitive" } },
          ],
        }
      : {}),
  };
  const where = applyScope(baseWhere, scope, "quotations");

  const [total, items] = await Promise.all([
    prisma.quote.count({ where }),
    prisma.quote.findMany({
      where,
      select: quoteListSelect,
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

export async function getQuote(id: string, scope?: ScopeActor): Promise<QuoteDetail> {
  const quote = await prisma.quote.findFirst({
    where: applyScope({ id, deletedAt: null }, scope, "quotations"),
    include: quoteDetailInclude,
  });
  if (!quote) {
    throw new NotFoundError("Quotation not found");
  }
  return quote;
}

/* ---------- create / update ---------- */

async function assertCustomerAndContact(
  customerId: string,
  contactId?: string,
): Promise<void> {
  const customer = await prisma.customer.findFirst({
    where: { id: customerId, deletedAt: null },
    select: { id: true },
  });
  if (!customer) {
    throw new ValidationError("Customer not found");
  }
  if (contactId) {
    const contact = await prisma.contact.findFirst({
      where: { id: contactId, customerId },
      select: { id: true },
    });
    if (!contact) {
      throw new ValidationError("Contact not found for this customer");
    }
  }
}

async function assertProductsExist(productIds: string[]): Promise<void> {
  const unique = [...new Set(productIds.filter(Boolean))];
  if (unique.length === 0) return;
  const count = await prisma.product.count({
    where: { id: { in: unique }, deletedAt: null },
  });
  if (count !== unique.length) {
    throw new ValidationError("One or more products not found");
  }
}

async function createItems(
  quoteId: string,
  items: CreateQuoteInput["items"],
): Promise<void> {
  await assertProductsExist(items.map((i) => i.productId ?? ""));
  for (const [index, item] of items.entries()) {
    const lineTotal = computeLineTotal(item.quantity, item.unitPrice, item.discountPercent);
    await prisma.quoteItem.create({
      data: {
        quoteId,
        productId: item.productId,
        description: item.description,
        specification: (item.specification ?? undefined) as Prisma.InputJsonValue | undefined,
        quantity: item.quantity,
        unitPrice: item.unitPrice,
        discountPercent: item.discountPercent,
        lineTotal,
        sortOrder: item.sortOrder ?? index,
      },
    });
  }
}

async function recalculateQuoteTotals(quoteId: string): Promise<void> {
  const quote = await prisma.quote.findUnique({
    where: { id: quoteId },
    select: { taxRatePercent: true },
  });
  if (!quote) return;

  const items = await prisma.quoteItem.findMany({
    where: { quoteId },
    select: { quantity: true, unitPrice: true, discountPercent: true },
  });

  const totals = computeQuoteTotals(
    items.map((item) => ({
      quantity: item.quantity,
      unitPrice: Number(item.unitPrice),
      discountPercent: Number(item.discountPercent),
    })),
    Number(quote.taxRatePercent),
  );
  await prisma.quote.update({
    where: { id: quoteId },
    data: {
      subtotal: totals.subtotal,
      discountTotal: totals.discountTotal,
      taxTotal: totals.taxTotal,
      total: totals.total,
    },
  });
}

export async function createQuote(input: CreateQuoteInput, actor: QuoteActor) {
  await assertCustomerAndContact(input.customerId, input.contactId);
  if (input.leadId) {
    const lead = await prisma.lead.findFirst({
      where: { id: input.leadId, deletedAt: null },
      select: { id: true },
    });
    if (!lead) throw new ValidationError("Lead not found");
  }
  if (input.assignedToId) {
    const user = await prisma.user.findFirst({
      where: { id: input.assignedToId, isActive: true },
      select: { id: true },
    });
    if (!user) throw new ValidationError("Assignee not found or inactive");
  }

  const quoteNumber = await nextQuoteNumber();
  const totals = computeQuoteTotals(input.items, input.taxRatePercent);

  const quote = await prisma.quote.create({
    data: {
      quoteNumber,
      status: "draft",
      customerId: input.customerId,
      contactId: input.contactId,
      leadId: input.leadId,
      assignedToId: input.assignedToId ?? actor.id,
      createdById: actor.id,
      currency: input.currency,
      taxRatePercent: input.taxRatePercent,
      subtotal: totals.subtotal,
      discountTotal: totals.discountTotal,
      taxTotal: totals.taxTotal,
      total: totals.total,
      notes: input.notes,
      internalNotes: input.internalNotes,
      terms: input.terms,
      validUntil: input.validUntil ? new Date(input.validUntil) : null,
      activities: {
        create: {
          type: "created",
          title: "Quotation created",
          description: `Created as draft with ${input.items.length} line item(s)`,
          userId: actor.id,
        },
      },
    },
  });

  await createItems(quote.id, input.items);
  return getQuote(quote.id, actor);
}

function assertNotFinal(quote: QuoteDetail, action: string): void {
  if (isFinalQuoteStatus(quote.status)) {
    throw new ValidationError(
      `Cannot ${action} a quotation in status "${quote.status}". Create a new quotation instead.`,
    );
  }
}

export async function updateQuote(
  id: string,
  input: UpdateQuoteInput,
  actor: QuoteActor,
) {
  const quote = await getQuote(id, actor);
  assertNotFinal(quote, "update");

  if (input.customerId || input.contactId) {
    const customerId = input.customerId ?? quote.customerId;
    await assertCustomerAndContact(customerId, input.contactId ?? quote.contactId ?? undefined);
  }
  if (input.assignedToId) {
    const user = await prisma.user.findFirst({
      where: { id: input.assignedToId, isActive: true },
      select: { id: true },
    });
    if (!user) throw new ValidationError("Assignee not found or inactive");
  }

  const data: Prisma.QuoteUpdateInput = {};
  if (input.customerId !== undefined) {
    data.customer = { connect: { id: input.customerId } };
  }
  if (input.contactId !== undefined) {
    data.contact = input.contactId ? { connect: { id: input.contactId } } : { disconnect: true };
  }
  if (input.leadId !== undefined) {
    data.lead = input.leadId ? { connect: { id: input.leadId } } : { disconnect: true };
  }
  if (input.assignedToId !== undefined) {
    data.assignedTo = input.assignedToId
      ? { connect: { id: input.assignedToId } }
      : { disconnect: true };
  }
  if (input.currency !== undefined) data.currency = input.currency;
  if (input.taxRatePercent !== undefined) data.taxRatePercent = input.taxRatePercent;
  if (input.notes !== undefined) data.notes = input.notes;
  if (input.internalNotes !== undefined) data.internalNotes = input.internalNotes;
  if (input.terms !== undefined) data.terms = input.terms;
  if (input.validUntil !== undefined) {
    data.validUntil = input.validUntil ? new Date(input.validUntil) : null;
  }

  if (input.items !== undefined) {
    await prisma.quoteItem.deleteMany({ where: { quoteId: id } });
    await createItems(id, input.items);
  }

  if (Object.keys(data).length > 0) {
    data.activities = {
      create: {
        type: "item_change",
        title: "Quotation updated",
        description: input.items !== undefined
          ? `Line items replaced (${input.items.length})`
          : "Header fields updated",
        userId: actor.id,
      },
    };
    await prisma.quote.update({ where: { id }, data });
  }

  if (input.items !== undefined || input.taxRatePercent !== undefined) {
    await recalculateQuoteTotals(id);
  }

  return getQuote(id, actor);
}

/* ---------- status workflow ---------- */

export async function changeQuoteStatus(
  id: string,
  input: ChangeQuoteStatusInput,
  actor: QuoteActor,
) {
  const quote = await getQuote(id, actor);

  if (input.status === quote.status) {
    return quote;
  }

  if (isFinalQuoteStatus(quote.status)) {
    throw new ValidationError(
      `Quotation is already in terminal status "${quote.status}"`,
    );
  }

  if (!canTransitionQuoteStatus(quote.status, input.status)) {
    throw new ValidationError(
      `Cannot transition from "${quote.status}" to "${input.status}"`,
    );
  }

  if ((input.status === "rejected" || input.status === "cancelled") && !input.reason) {
    throw new ValidationError("Reason is required for reject/cancel");
  }

  const now = new Date();
  const previous = quote.status;

  const statusFields: Prisma.QuoteUpdateInput = { status: input.status };
  if (input.status === "sent") statusFields.sentAt = now;
  if (input.status === "accepted") statusFields.acceptedAt = now;
  if (input.status === "rejected") statusFields.rejectedAt = now;
  if (input.status === "cancelled") statusFields.cancelledAt = now;
  if (input.status === "expired") statusFields.expiresAt = now;
  if (input.notes !== undefined) statusFields.notes = input.notes;

  // Snapshot revision on meaningful transitions (history preserved).
  const shouldSnapshot =
    input.status === "sent" ||
    input.status === "accepted" ||
    input.status === "rejected" ||
    previous === "negotiation";

  const snapshot = {
    quoteNumber: quote.quoteNumber,
    status: input.status,
    version: quote.version,
    customerId: quote.customerId,
    contactId: quote.contactId,
    currency: quote.currency,
    subtotal: String(quote.subtotal),
    discountTotal: String(quote.discountTotal),
    taxTotal: String(quote.taxTotal),
    total: String(quote.total),
    taxRatePercent: String(quote.taxRatePercent),
    notes: quote.notes,
    terms: quote.terms,
    validUntil: quote.validUntil?.toISOString() ?? null,
    items: quote.items.map((item) => ({
      id: item.id,
      productId: item.productId,
      description: item.description,
      specification: item.specification,
      quantity: item.quantity,
      unitPrice: String(item.unitPrice),
      discountPercent: String(item.discountPercent),
      lineTotal: String(item.lineTotal),
      sortOrder: item.sortOrder,
    })),
  };

  await prisma.$transaction(async (tx) => {
    await tx.quote.update({
      where: { id },
      data: {
        ...statusFields,
        activities: {
          create: {
            type: input.status === "sent" ? "sent" : "status_change",
            title: "Status changed",
            description: `${previous} → ${input.status}${input.reason ? ` (${input.reason})` : ""}`,
            metadata: { from: previous, to: input.status, reason: input.reason ?? null },
            userId: actor.id,
          },
        },
      },
    });

    if (shouldSnapshot) {
      const nextVersion = quote.version + 1;
      await tx.quote.update({
        where: { id },
        data: { version: nextVersion },
      });
      await tx.quoteRevision.create({
        data: {
          quoteId: id,
          version: nextVersion,
          status: input.status,
          reason: input.reason ?? `Status ${previous} → ${input.status}`,
          snapshot: snapshot as Prisma.InputJsonValue,
          userId: actor.id,
        },
      });
    }
  });

  if (
    (input.status === "accepted" || input.status === "rejected") &&
    quote.assignedToId &&
    quote.assignedToId !== actor.id
  ) {
    await notify({
      userId: quote.assignedToId,
      type: input.status === "accepted" ? "quote.accepted" : "quote.rejected",
      title: `Quotation ${quote.quoteNumber} ${input.status}`,
      body: input.reason ?? undefined,
      link: `/quotations/${quote.id}`,
      entityType: "quote",
      entityId: quote.id,
    });
  }

  await recordAudit({
    userId: actor.id,
    action: "quote.status_change",
    entityType: "quote",
    entityId: id,
    before: { status: previous },
    after: { status: input.status, reason: input.reason ?? null },
  });

  return getQuote(id, actor);
}

export async function assignQuote(id: string, input: AssignQuoteInput, actor: QuoteActor) {
  const quote = await getQuote(id, actor);

  if (input.assignedToId) {
    const assignee = await prisma.user.findFirst({
      where: { id: input.assignedToId, isActive: true },
      select: userSelect,
    });
    if (!assignee) {
      throw new ValidationError("Assignee not found or inactive");
    }
  }

  const previousName = quote.assignedTo?.name ?? quote.assignedTo?.email ?? "Unassigned";

  await prisma.quote.update({
    where: { id },
    data: {
      assignedToId: input.assignedToId ?? null,
      activities: {
        create: {
          type: "assigned",
          title: "Assignment changed",
          description: `${previousName} → ${input.assignedToId ? "new assignee" : "Unassigned"}`,
          metadata: { to: input.assignedToId },
          userId: actor.id,
        },
      },
    },
  });

  return getQuote(id, actor);
}

/* ---------- line items on existing quote ---------- */

export async function addQuoteItem(quoteId: string, input: AddQuoteItemInput, actor: QuoteActor) {
  const quote = await getQuote(quoteId, actor);
  assertNotFinal(quote, "add items to");
  await assertProductsExist(input.productId ? [input.productId] : []);

  const maxSort = quote.items.reduce((max, i) => Math.max(max, i.sortOrder), -1);
  const lineTotal = computeLineTotal(input.quantity, input.unitPrice, input.discountPercent);

  await prisma.quoteItem.create({
    data: {
      quoteId,
      productId: input.productId,
      description: input.description,
      specification: (input.specification ?? undefined) as Prisma.InputJsonValue | undefined,
      quantity: input.quantity,
      unitPrice: input.unitPrice,
      discountPercent: input.discountPercent,
      lineTotal,
      sortOrder: input.sortOrder ?? maxSort + 1,
    },
  });

  await recalculateQuoteTotals(quoteId);
  await prisma.quote.update({
    where: { id: quoteId },
    data: {
      activities: {
        create: {
          type: "item_change",
          title: "Line item added",
          description: input.description,
          userId: actor.id,
        },
      },
    },
  });

  return getQuote(quoteId, actor);
}

export async function updateQuoteItem(
  itemId: string,
  input: UpdateQuoteItemInput,
  actor: QuoteActor,
) {
  const item = await prisma.quoteItem.findUnique({
    where: { id: itemId },
    include: { quote: { include: quoteDetailInclude } },
  });
  if (!item) {
    throw new NotFoundError("Quote item not found");
  }
  await getQuote(item.quoteId, actor);
  assertNotFinal(item.quote, "update items on");

  const quantity = input.quantity ?? item.quantity;
  const unitPrice =
    input.unitPrice !== undefined ? Number(input.unitPrice) : Number(item.unitPrice);
  const discountPercent =
    input.discountPercent !== undefined
      ? input.discountPercent
      : Number(item.discountPercent);
  const lineTotal = computeLineTotal(quantity, unitPrice, discountPercent);

  await prisma.quoteItem.update({
    where: { id: itemId },
    data: {
      ...(input.productId !== undefined
        ? { productId: input.productId || null }
        : {}),
      ...(input.description !== undefined ? { description: input.description } : {}),
      ...(input.specification !== undefined
        ? {
            specification: input.specification
              ? (input.specification as Prisma.InputJsonValue)
              : Prisma.JsonNull,
          }
        : {}),
      quantity,
      unitPrice,
      discountPercent,
      lineTotal,
      ...(input.sortOrder !== undefined ? { sortOrder: input.sortOrder } : {}),
    },
  });

  await recalculateQuoteTotals(item.quoteId);
  await prisma.quote.update({
    where: { id: item.quoteId },
    data: {
      activities: {
        create: {
          type: "item_change",
          title: "Line item updated",
          description: input.description ?? item.description,
          userId: actor.id,
        },
      },
    },
  });

  return getQuote(item.quoteId);
}

export async function deleteQuoteItem(itemId: string, actor: QuoteActor) {
  const item = await prisma.quoteItem.findUnique({
    where: { id: itemId },
    include: { quote: { include: quoteDetailInclude } },
  });
  if (!item) {
    throw new NotFoundError("Quote item not found");
  }
  await getQuote(item.quoteId, actor);
  assertNotFinal(item.quote, "delete items from");

  await prisma.quoteItem.delete({ where: { id: itemId } });
  await recalculateQuoteTotals(item.quoteId);
  await prisma.quote.update({
    where: { id: item.quoteId },
    data: {
      activities: {
        create: {
          type: "item_change",
          title: "Line item removed",
          description: item.description,
          userId: actor.id,
        },
      },
    },
  });

  return getQuote(item.quoteId);
}

/* ---------- revisions ---------- */

export async function createRevision(quoteId: string, input: CreateRevisionInput, actor: QuoteActor) {
  const quote = await getQuote(quoteId, actor);

  const snapshot = {
    quoteNumber: quote.quoteNumber,
    status: quote.status,
    version: quote.version,
    customerId: quote.customerId,
    contactId: quote.contactId,
    currency: quote.currency,
    subtotal: String(quote.subtotal),
    discountTotal: String(quote.discountTotal),
    taxTotal: String(quote.taxTotal),
    total: String(quote.total),
    taxRatePercent: String(quote.taxRatePercent),
    notes: quote.notes,
    terms: quote.terms,
    validUntil: quote.validUntil?.toISOString() ?? null,
    items: quote.items.map((item) => ({
      id: item.id,
      productId: item.productId,
      description: item.description,
      specification: item.specification,
      quantity: item.quantity,
      unitPrice: String(item.unitPrice),
      discountPercent: String(item.discountPercent),
      lineTotal: String(item.lineTotal),
      sortOrder: item.sortOrder,
    })),
  };

  const nextVersion = quote.version + 1;

  await prisma.$transaction(async (tx) => {
    await tx.quote.update({
      where: { id: quoteId },
      data: {
        version: nextVersion,
        activities: {
          create: {
            type: "revision",
            title: `Revision v${nextVersion} created`,
            description: input.reason,
            userId: actor.id,
          },
        },
      },
    });
    await tx.quoteRevision.create({
      data: {
        quoteId,
        version: nextVersion,
        status: quote.status,
        reason: input.reason,
        snapshot: snapshot as Prisma.InputJsonValue,
        userId: actor.id,
      },
    });
  });

  return getQuote(quoteId, actor);
}

export async function listRevisions(quoteId: string, scope?: ScopeActor) {
  await getQuote(quoteId, scope);
  return prisma.quoteRevision.findMany({
    where: { quoteId },
    orderBy: { version: "desc" },
    include: { user: { select: userSelect } },
  });
}

/* ---------- archive (soft) ---------- */

export async function archiveQuote(id: string, archived: boolean, scope?: ScopeActor) {
  await getQuote(id, scope);
  await prisma.quote.update({
    where: { id },
    data: { archivedAt: archived ? new Date() : null },
  });
  return getQuote(id, scope);
}

/* ---------- dashboard helpers ---------- */

export async function countOpenQuotes(scope?: ScopeActor): Promise<number> {
  const baseWhere: Prisma.QuoteWhereInput = {
    deletedAt: null,
    archivedAt: null,
    status: { in: OPEN_QUOTE_STATUSES },
  };
  return prisma.quote.count({ where: applyScope(baseWhere, scope, "quotations") });
}

export async function countQuotesAwaitingResponse(scope?: ScopeActor): Promise<number> {
  const baseWhere: Prisma.QuoteWhereInput = {
    deletedAt: null,
    archivedAt: null,
    status: { in: ["sent", "viewed", "negotiation"] },
  };
  return prisma.quote.count({ where: applyScope(baseWhere, scope, "quotations") });
}

export { isFinalQuoteStatus };
