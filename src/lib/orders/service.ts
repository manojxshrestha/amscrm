import "server-only";
import { Prisma } from "@prisma/client";

import { prisma } from "@/lib/prisma";
import { NotFoundError, ValidationError } from "@/lib/errors";
import {
  OPEN_ORDER_STATUSES,
  canTransitionOrderStatus,
  formatOrderNumber,
  isFinalOrderStatus,
} from "@/lib/orders/constants";
import type {
  AddOrderItemInput,
  AssignOrderInput,
  ChangeOrderStatusInput,
  ConvertQuoteInput,
  CreateOrderInput,
  ListOrdersQuery,
  UpdateOrderInput,
  UpdateOrderItemInput,
} from "@/lib/orders/schemas";
import { computeLineTotal, computeQuoteTotals } from "@/lib/quotations/service";
import { getQuote } from "@/lib/quotations/service";
import { notify } from "@/lib/notifications/service";
import { recordAudit } from "@/lib/audit/service";
import { applyScope, type ScopeActor } from "@/lib/rbac/scope";

export type OrderActor = ScopeActor & { id: string };

export type Paged<T> = {
  items: T[];
  total: number;
  page: number;
  limit: number;
  pageCount: number;
};

const userSelect = { id: true, name: true, email: true } as const;

const orderListSelect = {
  id: true,
  orderNumber: true,
  status: true,
  currency: true,
  subtotal: true,
  discountTotal: true,
  taxTotal: true,
  total: true,
  requiredDate: true,
  archivedAt: true,
  createdAt: true,
  updatedAt: true,
  customer: { select: { id: true, name: true, type: true } },
  contact: { select: { id: true, firstName: true, lastName: true } },
  assignedTo: { select: userSelect },
  quote: { select: { id: true, quoteNumber: true } },
  _count: { select: { items: true, statusHistory: true } },
} as const;

export type OrderListItem = Prisma.OrderGetPayload<{ select: typeof orderListSelect }>;

const orderDetailInclude = {
  customer: { select: { id: true, name: true, type: true, email: true, phone: true } },
  contact: true,
  quote: { select: { id: true, quoteNumber: true, status: true } },
  assignedTo: { select: userSelect },
  createdBy: { select: userSelect },
  items: {
    orderBy: { sortOrder: "asc" as const },
    include: { product: { select: { id: true, sku: true, name: true } } },
  },
  statusHistory: {
    orderBy: { createdAt: "desc" as const },
    include: { user: { select: userSelect } },
    take: 50,
  },
};

export type OrderDetail = Prisma.OrderGetPayload<{ include: typeof orderDetailInclude }>;

/* ---------- helpers ---------- */

async function nextOrderNumber(): Promise<string> {
  const year = new Date().getFullYear();
  const prefix = `O-${year}-`;
  const last = await prisma.order.findFirst({
    where: { orderNumber: { startsWith: prefix } },
    orderBy: { orderNumber: "desc" },
    select: { orderNumber: true },
  });
  let sequence = 1;
  if (last) {
    const n = Number.parseInt(last.orderNumber.slice(prefix.length), 10);
    if (Number.isFinite(n)) sequence = n + 1;
  }
  return formatOrderNumber(sequence, year);
}

async function assertCustomer(customerId: string): Promise<void> {
  const customer = await prisma.customer.findFirst({
    where: { id: customerId, deletedAt: null },
    select: { id: true },
  });
  if (!customer) throw new ValidationError("Customer not found");
}

async function createItems(orderId: string, items: CreateOrderInput["items"]): Promise<void> {
  for (const [index, item] of items.entries()) {
    const lineTotal = computeLineTotal(item.quantity, item.unitPrice, item.discountPercent);
    await prisma.orderItem.create({
      data: {
        orderId,
        productId: item.productId,
        quoteItemId: item.quoteItemId,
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

async function recalculateOrderTotals(orderId: string): Promise<void> {
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    select: { taxRatePercent: true },
  });
  if (!order) return;
  const items = await prisma.orderItem.findMany({
    where: { orderId },
    select: { quantity: true, unitPrice: true, discountPercent: true },
  });
  const totals = computeQuoteTotals(
    items.map((i) => ({
      quantity: i.quantity,
      unitPrice: Number(i.unitPrice),
      discountPercent: Number(i.discountPercent),
    })),
    Number(order.taxRatePercent),
  );
  await prisma.order.update({
    where: { id: orderId },
    data: {
      subtotal: totals.subtotal,
      discountTotal: totals.discountTotal,
      taxTotal: totals.taxTotal,
      total: totals.total,
    },
  });
}

/* ---------- queries ---------- */

export async function listOrders(
  query: ListOrdersQuery,
  scope?: ScopeActor,
): Promise<Paged<OrderListItem>> {
  const baseWhere: Prisma.OrderWhereInput = {
    deletedAt: null,
    ...(query.includeArchived ? {} : { archivedAt: null }),
    ...(query.status ? { status: query.status } : {}),
    ...(query.filter === "open"
      ? { status: { in: OPEN_ORDER_STATUSES } }
      : query.filter !== "all"
        ? { status: query.filter }
        : {}),
    ...(query.customerId ? { customerId: query.customerId } : {}),
    ...(query.assignedToId ? { assignedToId: query.assignedToId } : {}),
    ...(query.q
      ? {
          OR: [
            { orderNumber: { contains: query.q, mode: "insensitive" } },
            { customer: { name: { contains: query.q, mode: "insensitive" } } },
            { notes: { contains: query.q, mode: "insensitive" } },
          ],
        }
      : {}),
  };
  const where = applyScope(baseWhere, scope, "orders");

  const [total, items] = await Promise.all([
    prisma.order.count({ where }),
    prisma.order.findMany({
      where,
      select: orderListSelect,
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

export async function getOrder(id: string, scope?: ScopeActor): Promise<OrderDetail> {
  const order = await prisma.order.findFirst({
    where: applyScope({ id, deletedAt: null }, scope, "orders"),
    include: orderDetailInclude,
  });
  if (!order) throw new NotFoundError("Order not found");
  return order;
}

/* ---------- create / update ---------- */

export async function createOrder(input: CreateOrderInput, actor: OrderActor) {
  await assertCustomer(input.customerId);
  if (input.quoteId) {
    const quote = await getQuote(input.quoteId);
    if (quote.customerId !== input.customerId) {
      throw new ValidationError("Quote belongs to a different customer");
    }
    const existing = await prisma.order.findUnique({
      where: { quoteId: input.quoteId },
      select: { id: true },
    });
    if (existing) {
      throw new ValidationError("An order already exists for this quotation");
    }
  }
  if (input.assignedToId) {
    const user = await prisma.user.findFirst({
      where: { id: input.assignedToId, isActive: true },
      select: { id: true },
    });
    if (!user) throw new ValidationError("Assignee not found or inactive");
  }

  const orderNumber = await nextOrderNumber();
  const totals = computeQuoteTotals(input.items, input.taxRatePercent);

  const order = await prisma.order.create({
    data: {
      orderNumber,
      status: "new",
      customerId: input.customerId,
      contactId: input.contactId,
      quoteId: input.quoteId,
      assignedToId: input.assignedToId ?? actor.id,
      createdById: actor.id,
      currency: input.currency,
      taxRatePercent: input.taxRatePercent,
      subtotal: totals.subtotal,
      discountTotal: totals.discountTotal,
      taxTotal: totals.taxTotal,
      total: totals.total,
      deliveryAddressLine1: input.deliveryAddressLine1,
      deliveryAddressLine2: input.deliveryAddressLine2,
      deliveryCity: input.deliveryCity,
      deliveryPostalCode: input.deliveryPostalCode,
      deliveryCountry: input.deliveryCountry,
      requiredDate: input.requiredDate ? new Date(input.requiredDate) : null,
      notes: input.notes,
      internalNotes: input.internalNotes,
      statusHistory: {
        create: {
          toStatus: "new",
          reason: "Order created",
          userId: actor.id,
        },
      },
    },
  });

  await createItems(order.id, input.items);
  return getOrder(order.id, actor);
}

function assertNotFinalOrder(order: OrderDetail, action: string): void {
  if (isFinalOrderStatus(order.status)) {
    throw new ValidationError(
      `Cannot ${action} an order in status "${order.status}"`,
    );
  }
}

export async function updateOrder(id: string, input: UpdateOrderInput, actor: OrderActor) {
  const order = await getOrder(id, actor);
  assertNotFinalOrder(order, "update");

  if (input.customerId) await assertCustomer(input.customerId);
  if (input.assignedToId) {
    const user = await prisma.user.findFirst({
      where: { id: input.assignedToId, isActive: true },
      select: { id: true },
    });
    if (!user) throw new ValidationError("Assignee not found or inactive");
  }

  const data: Prisma.OrderUpdateInput = {};
  if (input.customerId !== undefined) data.customer = { connect: { id: input.customerId } };
  if (input.contactId !== undefined) {
    data.contact = input.contactId ? { connect: { id: input.contactId } } : { disconnect: true };
  }
  if (input.assignedToId !== undefined) {
    data.assignedTo = input.assignedToId
      ? { connect: { id: input.assignedToId } }
      : { disconnect: true };
  }
  if (input.currency !== undefined) data.currency = input.currency;
  if (input.taxRatePercent !== undefined) data.taxRatePercent = input.taxRatePercent;
  if (input.deliveryAddressLine1 !== undefined) data.deliveryAddressLine1 = input.deliveryAddressLine1;
  if (input.deliveryAddressLine2 !== undefined) data.deliveryAddressLine2 = input.deliveryAddressLine2;
  if (input.deliveryCity !== undefined) data.deliveryCity = input.deliveryCity;
  if (input.deliveryPostalCode !== undefined) data.deliveryPostalCode = input.deliveryPostalCode;
  if (input.deliveryCountry !== undefined) data.deliveryCountry = input.deliveryCountry;
  if (input.requiredDate !== undefined) {
    data.requiredDate = input.requiredDate ? new Date(input.requiredDate) : null;
  }
  if (input.notes !== undefined) data.notes = input.notes;
  if (input.internalNotes !== undefined) data.internalNotes = input.internalNotes;

  if (input.items !== undefined) {
    await prisma.orderItem.deleteMany({ where: { orderId: id } });
    await createItems(id, input.items);
  }

  if (Object.keys(data).length > 0) {
    await prisma.order.update({ where: { id }, data });
  }
  if (input.items !== undefined || input.taxRatePercent !== undefined) {
    await recalculateOrderTotals(id);
  }

  return getOrder(id, actor);
}

/* ---------- status workflow ---------- */

const STATUS_TIMESTAMP: Partial<Record<string, keyof Prisma.OrderUpdateInput>> = {
  confirmed: "confirmedAt",
  production: "productionAt",
  ready: "readyAt",
  delivered: "deliveredAt",
  completed: "completedAt",
  cancelled: "cancelledAt",
  on_hold: "onHoldAt",
};

export async function changeOrderStatus(
  id: string,
  input: ChangeOrderStatusInput,
  actor: OrderActor,
) {
  const order = await getOrder(id, actor);
  if (input.status === order.status) return order;

  if (isFinalOrderStatus(order.status)) {
    throw new ValidationError(`Order is already in terminal status "${order.status}"`);
  }
  if (!canTransitionOrderStatus(order.status, input.status)) {
    throw new ValidationError(
      `Cannot transition from "${order.status}" to "${input.status}"`,
    );
  }
  if (input.status === "cancelled" && !input.reason) {
    throw new ValidationError("Reason is required to cancel an order");
  }

  const previous = order.status;
  const now = new Date();
  const data: Prisma.OrderUpdateInput = { status: input.status };
  const tsKey = STATUS_TIMESTAMP[input.status];
  if (tsKey) data[tsKey] = now;

  await prisma.order.update({
    where: { id },
    data: {
      ...data,
      statusHistory: {
        create: {
          fromStatus: previous,
          toStatus: input.status,
          reason: input.reason,
          userId: actor.id,
        },
      },
    },
  });

  if (order.assignedToId && order.assignedToId !== actor.id) {
    await notify({
      userId: order.assignedToId,
      type: "order.status_changed",
      title: `Order ${order.orderNumber}: ${previous} → ${input.status}`,
      body: input.reason ?? undefined,
      link: `/orders/${order.id}`,
      entityType: "order",
      entityId: order.id,
    });
  }

  await recordAudit({
    userId: actor.id,
    action: "order.status_change",
    entityType: "order",
    entityId: id,
    before: { status: previous },
    after: { status: input.status, reason: input.reason ?? null },
  });

  return getOrder(id, actor);
}

export async function assignOrder(id: string, input: AssignOrderInput, actor: OrderActor) {
  const order = await getOrder(id, actor);
  if (input.assignedToId) {
    const assignee = await prisma.user.findFirst({
      where: { id: input.assignedToId, isActive: true },
      select: userSelect,
    });
    if (!assignee) throw new ValidationError("Assignee not found or inactive");
  }
  const previousName = order.assignedTo?.name ?? order.assignedTo?.email ?? "Unassigned";
  await prisma.order.update({
    where: { id },
    data: {
      assignedToId: input.assignedToId ?? null,
      statusHistory: {
        create: {
          fromStatus: order.status,
          toStatus: order.status,
          reason: `Assignment: ${previousName} → ${input.assignedToId ? "new assignee" : "Unassigned"}`,
          userId: actor.id,
        },
      },
    },
  });

  if (input.assignedToId && input.assignedToId !== actor.id) {
    await notify({
      userId: input.assignedToId,
      type: "order.assigned",
      title: `Order assigned: ${order.orderNumber}`,
      link: `/orders/${order.id}`,
      entityType: "order",
      entityId: order.id,
    });
  }

  return getOrder(id, actor);
}

/* ---------- items ---------- */

export async function addOrderItem(orderId: string, input: AddOrderItemInput, actor: OrderActor) {
  const order = await getOrder(orderId, actor);
  assertNotFinalOrder(order, "add items to");
  const maxSort = order.items.reduce((max, i) => Math.max(max, i.sortOrder), -1);
  await prisma.orderItem.create({
    data: {
      orderId,
      productId: input.productId,
      quoteItemId: input.quoteItemId,
      description: input.description,
      specification: (input.specification ?? undefined) as Prisma.InputJsonValue | undefined,
      quantity: input.quantity,
      unitPrice: input.unitPrice,
      discountPercent: input.discountPercent,
      lineTotal: computeLineTotal(input.quantity, input.unitPrice, input.discountPercent),
      sortOrder: input.sortOrder ?? maxSort + 1,
    },
  });
  await recalculateOrderTotals(orderId);
  return getOrder(orderId, actor);
}

export async function updateOrderItem(itemId: string, input: UpdateOrderItemInput, actor: OrderActor) {
  const item = await prisma.orderItem.findUnique({
    where: { id: itemId },
    include: { order: { include: orderDetailInclude } },
  });
  if (!item) throw new NotFoundError("Order item not found");
  await getOrder(item.orderId, actor);
  assertNotFinalOrder(item.order, "update items on");

  const quantity = input.quantity ?? item.quantity;
  const unitPrice = input.unitPrice !== undefined ? input.unitPrice : Number(item.unitPrice);
  const discountPercent =
    input.discountPercent !== undefined ? input.discountPercent : Number(item.discountPercent);

  await prisma.orderItem.update({
    where: { id: itemId },
    data: {
      ...(input.productId !== undefined ? { productId: input.productId || null } : {}),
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
      lineTotal: computeLineTotal(quantity, unitPrice, discountPercent),
      ...(input.sortOrder !== undefined ? { sortOrder: input.sortOrder } : {}),
    },
  });
  await recalculateOrderTotals(item.orderId);
  return getOrder(item.orderId, actor);
}

export async function deleteOrderItem(itemId: string, scope?: ScopeActor) {
  const item = await prisma.orderItem.findUnique({
    where: { id: itemId },
    include: { order: { include: orderDetailInclude } },
  });
  if (!item) throw new NotFoundError("Order item not found");
  await getOrder(item.orderId, scope);
  assertNotFinalOrder(item.order, "delete items from");
  await prisma.orderItem.delete({ where: { id: itemId } });
  await recalculateOrderTotals(item.orderId);
  return getOrder(item.orderId, scope);
}

/* ---------- convert accepted quote → order ---------- */

export async function convertQuoteToOrder(quoteId: string, input: ConvertQuoteInput, actor: OrderActor) {
  const quote = await getQuote(quoteId, actor);

  if (quote.status !== "accepted") {
    throw new ValidationError("Only accepted quotations can be converted to orders");
  }
  if (quote.convertedAt || quote.orderId) {
    throw new ValidationError("This quotation has already been converted to an order");
  }

  const orderNumber = await nextOrderNumber();
  const items = quote.items.map((item, index) => ({
    productId: item.productId ?? undefined,
    description: item.description,
    specification:
      item.specification && typeof item.specification === "object"
        ? (item.specification as Record<string, unknown>)
        : undefined,
    quantity: item.quantity,
    unitPrice: Number(item.unitPrice),
    discountPercent: Number(item.discountPercent),
    sortOrder: item.sortOrder ?? index,
  }));

  const totals = computeQuoteTotals(items, Number(quote.taxRatePercent));
  const now = new Date();

  const order = await prisma.$transaction(async (tx) => {
    const created = await tx.order.create({
      data: {
        orderNumber,
        status: "new",
        customerId: quote.customerId,
        contactId: quote.contactId,
        quoteId: quote.id,
        assignedToId: input.assignedToId ?? quote.assignedToId ?? actor.id,
        createdById: actor.id,
        currency: quote.currency,
        taxRatePercent: quote.taxRatePercent,
        subtotal: totals.subtotal,
        discountTotal: totals.discountTotal,
        taxTotal: totals.taxTotal,
        total: totals.total,
        deliveryAddressLine1: input.deliveryAddressLine1,
        deliveryCity: input.deliveryCity,
        deliveryCountry: input.deliveryCountry,
        requiredDate: input.requiredDate ? new Date(input.requiredDate) : null,
        notes: input.notes ?? quote.notes,
        statusHistory: {
          create: {
            toStatus: "new",
            reason: `Converted from quotation ${quote.quoteNumber}`,
            userId: actor.id,
          },
        },
      },
    });

    for (const [index, item] of items.entries()) {
      await tx.orderItem.create({
        data: {
          orderId: created.id,
          productId: item.productId,
          description: item.description,
          specification: (item.specification ?? undefined) as Prisma.InputJsonValue | undefined,
          quantity: item.quantity,
          unitPrice: item.unitPrice,
          discountPercent: item.discountPercent,
          lineTotal: computeLineTotal(item.quantity, item.unitPrice, item.discountPercent),
          sortOrder: item.sortOrder ?? index,
        },
      });
    }

    await tx.quote.update({
      where: { id: quote.id },
      data: {
        orderId: created.id,
        convertedAt: now,
        activities: {
          create: {
            type: "converted",
            title: "Converted to order",
            description: orderNumber,
            metadata: { orderId: created.id, orderNumber },
            userId: actor.id,
          },
        },
      },
    });

    return created;
  });

  return getOrder(order.id, actor);
}

/* ---------- archive ---------- */

export async function archiveOrder(id: string, archived: boolean, scope?: ScopeActor) {
  await getOrder(id, scope);
  await prisma.order.update({
    where: { id },
    data: { archivedAt: archived ? new Date() : null },
  });
  return getOrder(id, scope);
}

/* ---------- dashboard ---------- */

export async function countOrdersInProduction(scope?: ScopeActor): Promise<number> {
  const baseWhere: Prisma.OrderWhereInput = {
    deletedAt: null,
    archivedAt: null,
    status: { in: ["processing", "production"] },
  };
  return prisma.order.count({ where: applyScope(baseWhere, scope, "orders") });
}

export async function countOpenOrders(scope?: ScopeActor): Promise<number> {
  const baseWhere: Prisma.OrderWhereInput = {
    deletedAt: null,
    archivedAt: null,
    status: { in: OPEN_ORDER_STATUSES },
  };
  return prisma.order.count({ where: applyScope(baseWhere, scope, "orders") });
}

export async function countOrdersReadyForDelivery(scope?: ScopeActor): Promise<number> {
  const baseWhere: Prisma.OrderWhereInput = {
    deletedAt: null,
    archivedAt: null,
    status: "ready",
  };
  return prisma.order.count({ where: applyScope(baseWhere, scope, "orders") });
}
