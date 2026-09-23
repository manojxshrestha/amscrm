"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

import { QuoteStatusBadge, QuoteVersionBadge, formatQuoteDate, formatQuoteMoney } from "@/components/quotations/badges";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  QUOTE_STATUS_LABELS,
  QUOTE_STATUSES,
  canTransitionQuoteStatus,
  isFinalQuoteStatus,
} from "@/lib/quotations/constants";

type UserRef = { id: string; name: string | null; email: string } | null;

type QuoteDetailPanelsProps = {
  quote: {
    id: string;
    quoteNumber: string;
    status: string;
    version: number;
    currency: string;
    subtotal: unknown;
    discountTotal: unknown;
    taxTotal: unknown;
    total: unknown;
    taxRatePercent: unknown;
    notes: string | null;
    internalNotes: string | null;
    terms: string | null;
    validUntil: Date | null;
    sentAt: Date | null;
    acceptedAt: Date | null;
    rejectedAt: Date | null;
    archivedAt: Date | null;
    createdAt: Date;
    customer: { id: string; name: string; type: string; email: string | null; phone: string | null };
    contact: { id: string; firstName: string; lastName: string | null; email: string | null } | null;
    lead: { id: string; title: string; status: string } | null;
    assignedTo: UserRef;
    createdBy: UserRef;
    items: {
      id: string;
      description: string;
      quantity: number;
      unitPrice: unknown;
      discountPercent: unknown;
      lineTotal: unknown;
      specification: unknown;
      product: { id: string; sku: string; name: string } | null;
    }[];
    revisions: {
      id: string;
      version: number;
      status: string;
      reason: string | null;
      createdAt: Date;
      user: UserRef;
    }[];
    activities: {
      id: string;
      type: string;
      title: string;
      description: string | null;
      createdAt: Date;
      user: UserRef;
    }[];
  };
};

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 py-2 text-sm">
      <dt className="text-zinc-500">{label}</dt>
      <dd className="text-right font-medium text-zinc-900 dark:text-zinc-100">{value}</dd>
    </div>
  );
}

export function QuoteHeaderPanel({ quote }: QuoteDetailPanelsProps) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const final = isFinalQuoteStatus(quote.status);

  async function transition(to: string) {
    const needsReason = to === "rejected" || to === "cancelled";
    let reason: string | undefined;
    if (needsReason) {
      const input = window.prompt(`Reason for ${QUOTE_STATUS_LABELS[to as keyof typeof QUOTE_STATUS_LABELS]}:`);
      if (!input || !input.trim()) return;
      reason = input.trim();
    } else {
      const ok = window.confirm(`Change status to ${QUOTE_STATUS_LABELS[to as keyof typeof QUOTE_STATUS_LABELS]}?`);
      if (!ok) return;
    }

    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/quotations/${quote.id}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: to, reason }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok) {
        setError(json?.error?.message ?? "Could not change status");
        return;
      }
      router.refresh();
    } catch {
      setError("Network error");
    } finally {
      setBusy(false);
    }
  }

  const nextStatuses = QUOTE_STATUSES.filter(
    (s) => s !== quote.status && canTransitionQuoteStatus(quote.status, s),
  );

  return (
    <div className="rounded-lg border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">{quote.quoteNumber}</h3>
          <QuoteStatusBadge status={quote.status} />
          <QuoteVersionBadge version={quote.version} />
        </div>
        <span className="text-xs text-zinc-500">
          Created {formatQuoteDate(quote.createdAt)}
        </span>
      </div>

      {error ? (
        <div className="mb-3 rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700 dark:border-rose-900 dark:bg-rose-950 dark:text-rose-300">
          {error}
        </div>
      ) : null}

      <dl className="divide-y divide-zinc-100">
        <Row label="Customer" value={quote.customer.name} />
        <Row
          label="Contact"
          value={
            quote.contact
              ? `${quote.contact.firstName} ${quote.contact.lastName ?? ""}`.trim()
              : "—"
          }
        />
        <Row label="Assigned to" value={quote.assignedTo?.name ?? quote.assignedTo?.email ?? "—"} />
        <Row label="Valid until" value={formatQuoteDate(quote.validUntil)} />
        <Row label="Sent" value={formatQuoteDate(quote.sentAt)} />
        <Row label="Subtotal" value={formatQuoteMoney(quote.subtotal, quote.currency)} />
        <Row label="Discounts" value={formatQuoteMoney(quote.discountTotal, quote.currency)} />
        <Row label={`Tax (${Number(quote.taxRatePercent)}%)`} value={formatQuoteMoney(quote.taxTotal, quote.currency)} />
        <Row label="Total" value={formatQuoteMoney(quote.total, quote.currency)} />
      </dl>

      {quote.lead ? (
        <div className="mt-3 border-t border-zinc-100 pt-3 text-sm">
          <span className="text-zinc-500">Related lead: </span>
          <a href={`/leads/${quote.lead.id}`} className="text-blue-600 hover:underline">
            {quote.lead.title}
          </a>
        </div>
      ) : null}

      {!final && nextStatuses.length > 0 ? (
        <div className="mt-4 flex flex-wrap gap-2 border-t border-zinc-100 pt-3">
          {nextStatuses.map((status) => (
            <button
              key={status}
              type="button"
              disabled={busy}
              onClick={() => transition(status)}
              className={cn(
                buttonVariants({ size: "sm", variant: status === "accepted" ? "default" : "outline" }),
                "disabled:opacity-50",
              )}
            >
              Mark {QUOTE_STATUS_LABELS[status]}
            </button>
          ))}
        </div>
      ) : null}

      {quote.internalNotes ? (
        <div className="mt-4 border-t border-zinc-100 pt-3">
          <p className="text-xs font-medium text-zinc-500">Internal notes</p>
          <p className="mt-1 whitespace-pre-wrap text-sm text-zinc-700 dark:text-zinc-300">{quote.internalNotes}</p>
        </div>
      ) : null}
    </div>
  );
}

export function QuoteItemsPanel({ quote }: QuoteDetailPanelsProps) {
  return (
    <div className="rounded-lg border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
      <h3 className="mb-3 text-sm font-semibold text-zinc-900 dark:text-zinc-100">Line items</h3>
      {quote.items.length === 0 ? (
        <p className="text-sm text-zinc-500">No line items.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-zinc-200 text-xs uppercase tracking-wide text-zinc-500 dark:border-zinc-700 dark:text-zinc-400">
              <tr>
                <th className="py-2 pr-3 font-medium">Description</th>
                <th className="py-2 pr-3 font-medium">Qty</th>
                <th className="py-2 pr-3 font-medium">Unit</th>
                <th className="py-2 pr-3 font-medium">Disc %</th>
                <th className="py-2 font-medium text-right">Line total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              {quote.items.map((item) => (
                <tr key={item.id}>
                  <td className="py-2 pr-3">
                    <p className="font-medium text-zinc-900 dark:text-zinc-100">{item.description}</p>
                    {item.product ? (
                      <p className="text-xs text-zinc-500">{item.product.sku}</p>
                    ) : null}
                  </td>
                  <td className="py-2 pr-3 text-zinc-600 dark:text-zinc-300">{item.quantity}</td>
                  <td className="py-2 pr-3 text-zinc-600 dark:text-zinc-300">
                    {formatQuoteMoney(item.unitPrice, quote.currency)}
                  </td>
                  <td className="py-2 pr-3 text-zinc-600 dark:text-zinc-300">{Number(item.discountPercent)}%</td>
                  <td className="py-2 text-right font-medium text-zinc-900 dark:text-zinc-100">
                    {formatQuoteMoney(item.lineTotal, quote.currency)}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <td colSpan={4} className="py-2 text-right text-zinc-500">
                  Subtotal
                </td>
                <td className="py-2 text-right font-medium">
                  {formatQuoteMoney(quote.subtotal, quote.currency)}
                </td>
              </tr>
              <tr>
                <td colSpan={4} className="py-1 text-right text-zinc-500">
                  Tax
                </td>
                <td className="py-1 text-right">
                  {formatQuoteMoney(quote.taxTotal, quote.currency)}
                </td>
              </tr>
              <tr>
                <td colSpan={4} className="py-1 text-right font-semibold text-zinc-900 dark:text-zinc-100">
                  Total
                </td>
                <td className="py-1 text-right font-semibold text-zinc-900 dark:text-zinc-100">
                  {formatQuoteMoney(quote.total, quote.currency)}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      )}

      {quote.notes ? (
        <div className="mt-4 border-t border-zinc-100 pt-3">
          <p className="text-xs font-medium text-zinc-500">Notes</p>
          <p className="mt-1 whitespace-pre-wrap text-sm text-zinc-700 dark:text-zinc-300">{quote.notes}</p>
        </div>
      ) : null}
      {quote.terms ? (
        <div className="mt-4 border-t border-zinc-100 pt-3">
          <p className="text-xs font-medium text-zinc-500">Terms</p>
          <p className="mt-1 whitespace-pre-wrap text-sm text-zinc-700 dark:text-zinc-300">{quote.terms}</p>
        </div>
      ) : null}
    </div>
  );
}

export function QuoteHistoryPanel({ quote }: QuoteDetailPanelsProps) {
  return (
    <div className="space-y-6">
      <div className="rounded-lg border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
        <h3 className="mb-3 text-sm font-semibold text-zinc-900 dark:text-zinc-100">Activity</h3>
        {quote.activities.length === 0 ? (
          <p className="text-sm text-zinc-500">No activity yet.</p>
        ) : (
          <ul className="space-y-3">
            {quote.activities.map((a) => (
              <li key={a.id} className="border-b border-zinc-100 pb-2 last:border-0 last:pb-0">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100">{a.title}</p>
                    {a.description ? (
                      <p className="text-xs text-zinc-600 dark:text-zinc-300">{a.description}</p>
                    ) : null}
                  </div>
                  <div className="text-right text-xs text-zinc-500">
                    <p>{formatQuoteDate(a.createdAt)}</p>
                    {a.user ? <p>{a.user.name ?? a.user.email}</p> : null}
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="rounded-lg border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
        <h3 className="mb-3 text-sm font-semibold text-zinc-900 dark:text-zinc-100">Revisions</h3>
        {quote.revisions.length === 0 ? (
          <p className="text-sm text-zinc-500">
            No revisions yet. Revisions are snapshotted on send/approve and manual create.
          </p>
        ) : (
          <ul className="divide-y divide-zinc-100">
            {quote.revisions.map((r) => (
              <li key={r.id} className="flex items-start justify-between gap-3 py-2 text-sm">
                <div>
                  <p className="font-medium text-zinc-900 dark:text-zinc-100">
                    v{r.version} · <QuoteStatusBadge status={r.status} />
                  </p>
                  {r.reason ? <p className="text-xs text-zinc-600 dark:text-zinc-300">{r.reason}</p> : null}
                </div>
                <div className="text-right text-xs text-zinc-500">
                  <p>{formatQuoteDate(r.createdAt)}</p>
                  {r.user ? <p>{r.user.name ?? r.user.email}</p> : null}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
