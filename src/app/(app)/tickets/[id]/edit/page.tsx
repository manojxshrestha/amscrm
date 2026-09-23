import { notFound } from "next/navigation";

import { requirePermission } from "@/lib/rbac/session";
import { prisma } from "@/lib/prisma";
import { getTicket } from "@/lib/tickets/service";
import { TicketForm } from "@/components/work/ticket-form";

export const dynamic = "force-dynamic";

export default async function EditTicketPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requirePermission("tickets.update");
  const { id } = await params;

  let ticket;
  try {
    ticket = await getTicket(id, user);
  } catch {
    notFound();
  }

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
        <h2 className="text-lg font-semibold tracking-tight">Edit ticket</h2>
        <p className="text-sm text-zinc-500 dark:text-zinc-400">
          {ticket.ticketNumber} · {ticket.subject}
        </p>
      </div>
      <TicketForm
        mode="edit"
        ticketId={ticket.id}
        users={users.map((u) => ({ id: u.id, label: u.name ?? u.email }))}
        customers={customers.map((c) => ({ id: c.id, label: c.name }))}
        initial={{
          subject: ticket.subject,
          description: ticket.description ?? undefined,
          priority: ticket.priority,
          source: ticket.source,
          assignedToId: ticket.assignedTo?.id ?? undefined,
          customerId: ticket.customer?.id ?? undefined,
          internalNotes: ticket.internalNotes ?? undefined,
        }}
      />
    </div>
  );
}
