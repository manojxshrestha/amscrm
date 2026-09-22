import Link from "next/link";
import { notFound } from "next/navigation";

import { requirePermission } from "@/lib/rbac/session";
import { getTicket } from "@/lib/tickets/service";
import { TICKET_STATUSES, canTransitionTicket, type TicketStatus } from "@/lib/tickets/constants";
import {
  TicketPriorityBadge,
  TicketStatusBadge,
  formatDate,
} from "@/components/work/badges";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { TicketActions } from "@/components/work/ticket-actions";
import { TicketComments } from "@/components/work/ticket-comments";

export const dynamic = "force-dynamic";

const statusLabels: Record<string, string> = {
  open: "Open",
  in_progress: "In progress",
  waiting: "Waiting",
  resolved: "Resolved",
  closed: "Closed",
};

const sourceLabels: Record<string, string> = {
  internal: "Internal",
  customer: "Customer",
};

export default async function TicketDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requirePermission("tickets.view");
  const { id } = await params;

  let ticket;
  try {
    ticket = await getTicket(id);
  } catch {
    notFound();
  }

  const current = ticket.status as TicketStatus;
  const nextStatuses = TICKET_STATUSES.filter(
    (s) => s !== current && canTransitionTicket(current, s),
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm text-zinc-500">{ticket.ticketNumber}</span>
            <h2 className="text-lg font-semibold tracking-tight">{ticket.subject}</h2>
            <TicketStatusBadge status={ticket.status} />
            <TicketPriorityBadge priority={ticket.priority} />
          </div>
          <p className="text-sm text-zinc-500">
            {sourceLabels[ticket.source] ?? ticket.source} · Created {formatDate(ticket.createdAt)}
            {ticket.assignedTo ? ` · ${ticket.assignedTo.name ?? ticket.assignedTo.email}` : ""}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link href={`/tickets/${ticket.id}/edit`} className={cn(buttonVariants({ variant: "outline", size: "sm" }))}>
            Edit
          </Link>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <section className="rounded-lg border border-zinc-200 bg-white p-4">
            <h3 className="text-sm font-semibold text-zinc-900">Description</h3>
            <p className="mt-2 whitespace-pre-wrap text-sm text-zinc-700">
              {ticket.description || "No description."}
            </p>
          </section>

          {ticket.resolution ? (
            <section className="rounded-lg border border-emerald-200 bg-emerald-50 p-4">
              <h3 className="text-sm font-semibold text-emerald-900">Resolution</h3>
              <p className="mt-2 whitespace-pre-wrap text-sm text-emerald-800">{ticket.resolution}</p>
            </section>
          ) : null}

          <section className="rounded-lg border border-zinc-200 bg-white p-4">
            <h3 className="text-sm font-semibold text-zinc-900">Comments</h3>
            <TicketComments
              ticketId={ticket.id}
              initialComments={ticket.comments.map((c) => ({
                id: c.id,
                body: c.body,
                isInternal: c.isInternal,
                userName: c.user?.name ?? c.user?.email ?? "Unknown",
                createdAt: c.createdAt.toISOString(),
              }))}
            />
          </section>

          {ticket.tasks.length > 0 ? (
            <section className="rounded-lg border border-zinc-200 bg-white p-4">
              <h3 className="text-sm font-semibold text-zinc-900">Linked tasks</h3>
              <ul className="mt-2 divide-y divide-zinc-100 text-sm">
                {ticket.tasks.map((t) => (
                  <li key={t.id} className="py-2">
                    <Link href={`/tasks/${t.id}`} className="font-medium text-zinc-900 hover:underline">
                      {t.title}
                    </Link>
                    <span className="ml-2 text-xs text-zinc-500">{statusLabels[t.status] ?? t.status}</span>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
        </div>

        <div className="space-y-4">
          <section className="rounded-lg border border-zinc-200 bg-white p-4 text-sm">
            <h3 className="mb-3 text-sm font-semibold text-zinc-900">Details</h3>
            <dl className="space-y-2">
              <div className="flex justify-between gap-3">
                <dt className="text-zinc-500">Customer</dt>
                <dd className="text-zinc-800">
                  {ticket.customer ? (
                    <Link href={`/customers/${ticket.customer.id}`} className="hover:underline">
                      {ticket.customer.name}
                    </Link>
                  ) : (
                    "—"
                  )}
                </dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-zinc-500">Contact</dt>
                <dd className="text-zinc-800">
                  {ticket.contact
                    ? `${ticket.contact.firstName}${ticket.contact.lastName ? ` ${ticket.contact.lastName}` : ""}`
                    : "—"}
                </dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-zinc-500">Lead</dt>
                <dd className="text-zinc-800">
                  {ticket.lead ? (
                    <Link href={`/leads/${ticket.lead.id}`} className="hover:underline">
                      {ticket.lead.title}
                    </Link>
                  ) : (
                    "—"
                  )}
                </dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-zinc-500">Quote</dt>
                <dd className="text-zinc-800">
                  {ticket.quote ? (
                    <Link href={`/quotations/${ticket.quote.id}`} className="hover:underline">
                      {ticket.quote.quoteNumber}
                    </Link>
                  ) : (
                    "—"
                  )}
                </dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-zinc-500">Order</dt>
                <dd className="text-zinc-800">
                  {ticket.order ? (
                    <Link href={`/orders/${ticket.order.id}`} className="hover:underline">
                      {ticket.order.orderNumber}
                    </Link>
                  ) : (
                    "—"
                  )}
                </dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-zinc-500">Resolved</dt>
                <dd className="text-zinc-800">{formatDate(ticket.resolvedAt)}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-zinc-500">Closed</dt>
                <dd className="text-zinc-800">{formatDate(ticket.closedAt)}</dd>
              </div>
            </dl>
          </section>

          {ticket.internalNotes ? (
            <section className="rounded-lg border border-zinc-200 bg-white p-4 text-sm">
              <h3 className="mb-2 text-sm font-semibold text-zinc-900">Internal notes</h3>
              <p className="whitespace-pre-wrap text-zinc-700">{ticket.internalNotes}</p>
            </section>
          ) : null}

          <TicketActions
            ticketId={ticket.id}
            nextStatuses={nextStatuses.map((s) => ({ value: s, label: statusLabels[s] }))}
          />
        </div>
      </div>
    </div>
  );
}
