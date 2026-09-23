import { requirePermission } from "@/lib/rbac/session";
import { prisma } from "@/lib/prisma";
import { TicketForm } from "@/components/work/ticket-form";

export const dynamic = "force-dynamic";

export default async function NewTicketPage() {
  await requirePermission("tickets.create");

  const [users, customers] = await Promise.all([
    prisma.user.findMany({
      where: { isActive: true },
      select: { id: true, name: true, email: true },
      orderBy: { name: "asc" },
    }),
    prisma.customer.findMany({
      where: { deletedAt: null },
      select: { id: true, name: true },
      orderBy: { name: "asc" },
      take: 500,
    }),
  ]);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-semibold tracking-tight">New ticket</h2>
        <p className="text-sm text-zinc-500 dark:text-zinc-400">Log a customer or internal issue</p>
      </div>
      <TicketForm
        users={users.map((u) => ({ id: u.id, label: u.name ?? u.email }))}
        customers={customers.map((c) => ({ id: c.id, label: c.name }))}
      />
    </div>
  );
}
