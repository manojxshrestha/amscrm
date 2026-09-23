"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

import { OrderStatusBadge, formatOrderDate, formatOrderMoney } from "@/components/orders/badges";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  ORDER_STATUS_LABELS,
  ORDER_STATUSES,
  canTransitionOrderStatus,
  isFinalOrderStatus,
} from "@/lib/orders/constants";

type UserRef = { id: string; name: string | null; email: string } | null;

type OrderDetailPanelsProps = {
  order: {
    id: string;
    orderNumber: string;
    status: string;
    currency: string;
    subtotal: unknown;
    discountTotal: unknown;
    taxTotal: unknown;
    total: unknown;
    taxRatePercent: unknown;
    requiredDate: Date | null;
    deliveryAddressLine1: string | null;
    deliveryCity: string | null;
    deliveryCountry: string | null;
    notes: string | null;
    internalNotes: string | null;
    createdAt: Date;
    customer: { id: string; name: string; type: string };
    contact: { id: string; firstName: string; lastName: string | null } | null;
    quote: { id: string; quoteNumber: string; status: string } | null;
    assignedTo: UserRef;
    createdBy: UserRef;
    items: {
      id: string;
      description: string;
      quantity: number;
      unitPrice: unknown;
      discountPercent: unknown;
      lineTotal: unknown;
      product: { id: string; sku: string; name: string } | null;
    }[];
    statusHistory: {
      id: string;
      fromStatus: string | null;
      toStatus: string;
      reason: string | null;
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

export function OrderHeaderPanel({ order }: OrderDetailPanelsProps) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const final = isFinalOrderStatus(order.status);

  async function transition(to: string) {
    let reason: string | undefined;
    if (to === "cancelled") {
      const input = window.prompt("Reason for cancellation:");
      if (!input || !input.trim()) return;
      reason = input.trim();
    } else {
      const label = ORDER_STATUS_LABELS[to as keyof typeof ORDER_STATUS_LABELS] ?? to;
      const ok = window.confirm(`Change status to ${label}?`);
      if (!ok) return;
    }

    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/orders/${order.id}/status`, {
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

  const nextStatuses = ORDER_STATUSES.filter(
    (s) => s !== order.status && canTransitionOrderStatus(order.status, s),
  );

  return (
    <div className="rounded-lg border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">{order.orderNumber}</h3>
          <OrderStatusBadge status={order.status} />
        </div>
        <span className="text-xs text-zinc-500">Created {formatOrderDate(order.createdAt)}</span>
      </div>

      {error ? (
        <div className="mb-3 rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700 dark:border-rose-900 dark:bg-rose-950 dark:text-rose-300">
          {error}
        </div>
      ) : null}

      <dl className="divide-y divide-zinc-100">
        <Row label="Customer" value={order.customer.name} />
        <Row
          label="Contact"
          value={
            order.contact
              ? `${order.contact.firstName} ${order.contact.lastName ?? ""}`.trim()
              : "—"
          }
        />
        <Row label="Assigned to" value={order.assignedTo?.name ?? order.assignedTo?.email ?? "—"} />
        <Row label="Required date" value={formatOrderDate(order.requiredDate)} />
        <Row
          label="Delivery"
          value={
            [order.deliveryAddressLine1, order.deliveryCity, order.deliveryCountry]
              .filter(Boolean)
              .join(", ") || "—"
          }
        />
        <Row label="Subtotal" value={formatOrderMoney(order.subtotal, order.currency)} />
        <Row label="Discounts" value={formatOrderMoney(order.discountTotal, order.currency)} />
        <Row
          label={`Tax (${Number(order.taxRatePercent)}%)`}
          value={formatOrderMoney(order.taxTotal, order.currency)}
        />
        <Row label="Total" value={formatOrderMoney(order.total, order.currency)} />
      </dl>

      {order.quote ? (
        <div className="mt-3 border-t border-zinc-100 pt-3 text-sm">
          <span className="text-zinc-500">From quote: </span>
          <a href={`/quotations/${order.quote.id}`} className="text-blue-600 hover:underline">
            {order.quote.quoteNumber}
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
                buttonVariants({
                  size: "sm",
                  variant: status === "completed" ? "default" : "outline",
                }),
                "disabled:opacity-50",
              )}
            >
              {ORDER_STATUS_LABELS[status]}
            </button>
          ))}
        </div>
      ) : null}

      {order.internalNotes ? (
        <div className="mt-4 border-t border-zinc-100 pt-3">
          <p className="text-xs font-medium text-zinc-500">Internal notes</p>
          <p className="mt-1 whitespace-pre-wrap text-sm text-zinc-700 dark:text-zinc-300">{order.internalNotes}</p>
        </div>
      ) : null}
    </div>
  );
}

export function OrderItemsPanel({ order }: OrderDetailPanelsProps) {
  return (
    <div className="rounded-lg border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
      <h3 className="mb-3 text-sm font-semibold text-zinc-900 dark:text-zinc-100">Line items</h3>
      {order.items.length === 0 ? (
        <p className="text-sm text-zinc-500">No line items.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-zinc-200 text-xs uppercase tracking-wide text-zinc-500 dark:border-zinc-700 dark:text-zinc-400">
              <tr>
                <th className="py-2 pr-3 font-medium">Description</th>
                <th className="py-2 pr-3 font-medium">Qty</th>
                <th className="py-2 pr-3 font-medium">Unit</th>
                <th className="py-2 font-medium text-right">Line total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              {order.items.map((item) => (
                <tr key={item.id}>
                  <td className="py-2 pr-3">
                    <p className="font-medium text-zinc-900 dark:text-zinc-100">{item.description}</p>
                    {item.product ? (
                      <p className="text-xs text-zinc-500">{item.product.sku}</p>
                    ) : null}
                  </td>
                  <td className="py-2 pr-3 text-zinc-600 dark:text-zinc-400">{item.quantity}</td>
                  <td className="py-2 pr-3 text-zinc-600 dark:text-zinc-400">
                    {formatOrderMoney(item.unitPrice, order.currency)}
                  </td>
                  <td className="py-2 text-right font-medium text-zinc-900 dark:text-zinc-100">
                    {formatOrderMoney(item.lineTotal, order.currency)}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <td colSpan={3} className="py-2 text-right text-zinc-500">
                  Subtotal
                </td>
                <td className="py-2 text-right font-medium">
                  {formatOrderMoney(order.subtotal, order.currency)}
                </td>
              </tr>
              <tr>
                <td colSpan={3} className="py-1 text-right font-semibold text-zinc-900 dark:text-zinc-100">
                  Total
                </td>
                <td className="py-1 text-right font-semibold text-zinc-900 dark:text-zinc-100">
                  {formatOrderMoney(order.total, order.currency)}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      )}

      {order.notes ? (
        <div className="mt-4 border-t border-zinc-100 pt-3">
          <p className="text-xs font-medium text-zinc-500">Notes</p>
          <p className="mt-1 whitespace-pre-wrap text-sm text-zinc-700 dark:text-zinc-300">{order.notes}</p>
        </div>
      ) : null}
    </div>
  );
}

export function OrderHistoryPanel({ order }: OrderDetailPanelsProps) {
  return (
    <div className="rounded-lg border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
      <h3 className="mb-3 text-sm font-semibold text-zinc-900 dark:text-zinc-100">Status history</h3>
      {order.statusHistory.length === 0 ? (
        <p className="text-sm text-zinc-500">No history yet.</p>
      ) : (
        <ul className="divide-y divide-zinc-100">
          {order.statusHistory.map((h) => (
            <li key={h.id} className="flex items-start justify-between gap-3 py-2 text-sm">
              <div>
                <p className="font-medium text-zinc-900 dark:text-zinc-100">
                  {h.fromStatus ? (
                    <>
                      {h.fromStatus} → {h.toStatus}
                    </>
                  ) : (
                    h.toStatus
                  )}
                </p>
                {h.reason ? <p className="text-xs text-zinc-600 dark:text-zinc-400">{h.reason}</p> : null}
              </div>
              <div className="text-right text-xs text-zinc-500">
                <p>{formatOrderDate(h.createdAt)}</p>
                {h.user ? <p>{h.user.name ?? h.user.email}</p> : null}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
