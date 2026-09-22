import Link from "next/link";

import { requirePermission } from "@/lib/rbac/session";
import { getOrder } from "@/lib/orders/service";
import { isFinalOrderStatus } from "@/lib/orders/constants";
import { prisma } from "@/lib/prisma";
import { OrderForm } from "@/components/orders/order-form";
import {
  OrderHeaderPanel,
  OrderHistoryPanel,
  OrderItemsPanel,
} from "@/components/orders/order-detail-panels";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function OrderDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requirePermission("orders.view");
  const { id } = await params;
  const order = await getOrder(id);
  const editable = !isFinalOrderStatus(order.status);

  const [customers, products] = await Promise.all([
    prisma.customer.findMany({
      where: { deletedAt: null },
      orderBy: { name: "asc" },
      select: {
        id: true,
        name: true,
        contacts: {
          orderBy: [{ isPrimary: "desc" }, { firstName: "asc" }],
          select: { id: true, firstName: true, lastName: true },
        },
      },
    }),
    prisma.product.findMany({
      where: { deletedAt: null, isActive: true },
      orderBy: { name: "asc" },
      select: { id: true, sku: true, name: true, priceEur: true },
    }),
  ]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold tracking-tight">{order.orderNumber}</h2>
          <p className="text-sm text-zinc-500">Order detail</p>
        </div>
        <div className="flex items-center gap-2">
          <Link href="/orders" className={cn(buttonVariants({ variant: "outline", size: "sm" }))}>
            Back to orders
          </Link>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="space-y-6">
          <OrderHeaderPanel order={order} />
          <OrderItemsPanel order={order} />
        </div>
        <div className="space-y-6">
          <OrderHistoryPanel order={order} />
          {editable ? (
            <div className="rounded-lg border border-zinc-200 bg-white p-4">
              <h3 className="mb-3 text-sm font-semibold text-zinc-900">Edit order</h3>
              <OrderForm
                mode="edit"
                orderId={order.id}
                customers={customers}
                products={products}
                defaultValues={{
                  customerId: order.customerId,
                  contactId: order.contactId ?? undefined,
                  currency: order.currency,
                  taxRatePercent: Number(order.taxRatePercent),
                  deliveryAddressLine1: order.deliveryAddressLine1 ?? undefined,
                  deliveryCity: order.deliveryCity ?? undefined,
                  deliveryCountry: order.deliveryCountry ?? undefined,
                  requiredDate: order.requiredDate
                    ? order.requiredDate.toISOString().slice(0, 10)
                    : undefined,
                  notes: order.notes ?? undefined,
                  internalNotes: order.internalNotes ?? undefined,
                  assignedToId: order.assignedToId ?? undefined,
                  items: order.items.map((item) => ({
                    productId: item.productId,
                    description: item.description,
                    quantity: item.quantity,
                    unitPrice: Number(item.unitPrice),
                    discountPercent: Number(item.discountPercent),
                  })),
                }}
              />
            </div>
          ) : (
            <div className="rounded-lg border border-zinc-200 bg-zinc-50 p-4 text-sm text-zinc-600">
              This order is in a terminal status and cannot be edited. Status history is
              preserved above.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
