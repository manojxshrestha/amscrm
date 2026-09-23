import Link from "next/link";

import { requirePermission } from "@/lib/rbac/session";
import { prisma } from "@/lib/prisma";
import { OrderForm } from "@/components/orders/order-form";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function NewOrderPage() {
  await requirePermission("orders.create");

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
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold tracking-tight">New order</h2>
          <p className="text-sm text-zinc-500 dark:text-zinc-400">Create a new customer order</p>
        </div>
        <Link href="/orders" className={cn(buttonVariants({ variant: "outline", size: "sm" }))}>
          Back to orders
        </Link>
      </div>

      <div className="max-w-4xl rounded-lg border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-900">
        <OrderForm mode="create" customers={customers} products={products} />
      </div>
    </div>
  );
}
