"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";

import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export const inputClass =
  "h-9 w-full rounded-md border border-zinc-200 bg-white px-3 text-sm focus:border-zinc-400 focus:outline-none";
export const labelClass = "block text-xs font-medium text-zinc-600 mb-1";
export const selectClass =
  "h-9 w-full rounded-md border border-zinc-200 bg-white px-2 text-sm focus:border-zinc-400 focus:outline-none";

type CustomerOption = {
  id: string;
  name: string;
  contacts?: { id: string; firstName: string; lastName: string | null }[];
};
type ProductOption = { id: string; sku: string; name: string; priceEur: unknown };

type LineDraft = {
  key: string;
  productId: string;
  description: string;
  quantity: number;
  unitPrice: number;
  discountPercent: number;
};

function newLine(): LineDraft {
  return {
    key: crypto.randomUUID(),
    productId: "",
    description: "",
    quantity: 1,
    unitPrice: 0,
    discountPercent: 0,
  };
}

function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

type OrderFormProps = {
  mode: "create" | "edit";
  orderId?: string;
  customers: CustomerOption[];
  products: ProductOption[];
  defaultValues?: {
    customerId?: string;
    contactId?: string;
    currency?: string;
    taxRatePercent?: number;
    deliveryAddressLine1?: string;
    deliveryCity?: string;
    deliveryCountry?: string;
    requiredDate?: string;
    notes?: string;
    internalNotes?: string;
    assignedToId?: string;
    items?: {
      productId?: string | null;
      description: string;
      quantity: number;
      unitPrice: number | string;
      discountPercent?: number | string;
    }[];
  };
};

export function OrderForm({
  mode,
  orderId,
  customers,
  products,
  defaultValues,
}: OrderFormProps) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [customerId, setCustomerId] = useState(defaultValues?.customerId ?? "");
  const [taxRate, setTaxRate] = useState(defaultValues?.taxRatePercent ?? 0);
  const [lines, setLines] = useState<LineDraft[]>(() => {
    if (defaultValues?.items?.length) {
      return defaultValues.items.map((item) => ({
        key: crypto.randomUUID(),
        productId: item.productId ?? "",
        description: item.description,
        quantity: item.quantity,
        unitPrice: Number(item.unitPrice),
        discountPercent: Number(item.discountPercent ?? 0),
      }));
    }
    return [newLine()];
  });

  const selectedCustomer = useMemo(
    () => customers.find((c) => c.id === customerId),
    [customers, customerId],
  );

  const totals = useMemo(() => {
    let gross = 0;
    let net = 0;
    for (const line of lines) {
      const lineGross = line.quantity * line.unitPrice;
      const lineNet = lineGross * (1 - line.discountPercent / 100);
      gross += lineGross;
      net += lineNet;
    }
    const taxTotal = net * (taxRate / 100);
    return {
      subtotal: round2(net),
      discountTotal: round2(gross - net),
      taxTotal: round2(taxTotal),
      total: round2(net + taxTotal),
    };
  }, [lines, taxRate]);

  function updateLine(key: string, patch: Partial<LineDraft>) {
    setLines((prev) => prev.map((l) => (l.key === key ? { ...l, ...patch } : l)));
  }

  function applyProduct(key: string, productId: string) {
    const product = products.find((p) => p.id === productId);
    if (!product) {
      updateLine(key, { productId: "" });
      return;
    }
    const price =
      product.priceEur === null || product.priceEur === undefined
        ? 0
        : Number(String(product.priceEur));
    updateLine(key, {
      productId,
      description: product.name,
      unitPrice: Number.isFinite(price) ? price : 0,
    });
  }

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);

    const validLines = lines.filter((l) => l.description.trim() && l.quantity > 0);
    if (validLines.length === 0) {
      setError("Add at least one line item with a description");
      return;
    }
    if (!customerId) {
      setError("Customer is required");
      return;
    }

    setSaving(true);
    const form = new FormData(e.currentTarget);

    const payload = {
      customerId,
      contactId: String(form.get("contactId") ?? "") || undefined,
      assignedToId: String(form.get("assignedToId") ?? "") || undefined,
      currency: String(form.get("currency") ?? "EUR"),
      taxRatePercent: taxRate,
      deliveryAddressLine1: String(form.get("deliveryAddressLine1") ?? "").trim() || undefined,
      deliveryCity: String(form.get("deliveryCity") ?? "").trim() || undefined,
      deliveryCountry: String(form.get("deliveryCountry") ?? "").trim() || undefined,
      requiredDate: String(form.get("requiredDate") ?? "") || undefined,
      notes: String(form.get("notes") ?? "").trim() || undefined,
      internalNotes: String(form.get("internalNotes") ?? "").trim() || undefined,
      items: validLines.map((l, index) => ({
        productId: l.productId || undefined,
        description: l.description.trim(),
        quantity: l.quantity,
        unitPrice: l.unitPrice,
        discountPercent: l.discountPercent,
        sortOrder: index,
      })),
    };

    try {
      const url = mode === "create" ? "/api/orders" : `/api/orders/${orderId}`;
      const res = await fetch(url, {
        method: mode === "create" ? "POST" : "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok) {
        setError(json?.error?.message ?? "Could not save order");
        setSaving(false);
        return;
      }
      const id = mode === "create" ? json?.data?.id : orderId;
      router.push(id ? `/orders/${id}` : "/orders");
      router.refresh();
    } catch {
      setError("Network error — please try again");
      setSaving(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-6">
      {error ? (
        <div className="rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
          {error}
        </div>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className={labelClass} htmlFor="customerId">
            Customer *
          </label>
          <select
            id="customerId"
            name="customerId"
            required
            value={customerId}
            onChange={(e) => setCustomerId(e.target.value)}
            className={selectClass}
          >
            <option value="">Select customer…</option>
            {customers.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className={labelClass} htmlFor="contactId">
            Contact
          </label>
          <select id="contactId" name="contactId" className={selectClass} disabled={!selectedCustomer}>
            <option value="">— None —</option>
            {(selectedCustomer?.contacts ?? []).map((ct) => (
              <option key={ct.id} value={ct.id}>
                {ct.firstName} {ct.lastName ?? ""}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-4">
        <div>
          <label className={labelClass} htmlFor="currency">
            Currency
          </label>
          <select id="currency" name="currency" defaultValue={defaultValues?.currency ?? "EUR"} className={selectClass}>
            <option value="EUR">EUR</option>
            <option value="USD">USD</option>
            <option value="GBP">GBP</option>
          </select>
        </div>
        <div>
          <label className={labelClass} htmlFor="taxRate">
            Tax rate (%)
          </label>
          <input
            id="taxRate"
            name="taxRate"
            type="number"
            step="0.01"
            min="0"
            max="100"
            value={taxRate}
            onChange={(e) => setTaxRate(Number(e.target.value) || 0)}
            className={inputClass}
          />
        </div>
        <div>
          <label className={labelClass} htmlFor="requiredDate">
            Required date
          </label>
          <input
            id="requiredDate"
            name="requiredDate"
            type="date"
            defaultValue={defaultValues?.requiredDate ?? ""}
            className={inputClass}
          />
        </div>
        <div>
          <label className={labelClass} htmlFor="deliveryCity">
            Delivery city
          </label>
          <input id="deliveryCity" name="deliveryCity" defaultValue={defaultValues?.deliveryCity ?? ""} className={inputClass} />
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className={labelClass} htmlFor="deliveryAddressLine1">
            Delivery address
          </label>
          <input
            id="deliveryAddressLine1"
            name="deliveryAddressLine1"
            defaultValue={defaultValues?.deliveryAddressLine1 ?? ""}
            className={inputClass}
          />
        </div>
        <div>
          <label className={labelClass} htmlFor="deliveryCountry">
            Delivery country
          </label>
          <input
            id="deliveryCountry"
            name="deliveryCountry"
            defaultValue={defaultValues?.deliveryCountry ?? ""}
            className={inputClass}
          />
        </div>
      </div>

      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <p className="text-sm font-medium text-zinc-900">Line items *</p>
          <button
            type="button"
            onClick={() => setLines((prev) => [...prev, newLine()])}
            className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
          >
            Add line
          </button>
        </div>

        {lines.map((line) => (
          <div
            key={line.key}
            className="grid gap-2 rounded-md border border-zinc-200 bg-zinc-50 p-3 sm:grid-cols-12"
          >
            <div className="sm:col-span-3">
              <label className={labelClass}>Product</label>
              <select
                value={line.productId}
                onChange={(e) => applyProduct(line.key, e.target.value)}
                className={selectClass}
              >
                <option value="">Custom / free text</option>
                {products.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.sku} — {p.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-4">
              <label className={labelClass}>Description *</label>
              <input
                required
                value={line.description}
                onChange={(e) => updateLine(line.key, { description: e.target.value })}
                className={inputClass}
              />
            </div>
            <div className="sm:col-span-1">
              <label className={labelClass}>Qty</label>
              <input
                type="number"
                min={1}
                step={1}
                value={line.quantity}
                onChange={(e) =>
                  updateLine(line.key, { quantity: Math.max(1, Number(e.target.value) || 1) })
                }
                className={inputClass}
              />
            </div>
            <div className="sm:col-span-2">
              <label className={labelClass}>Unit price</label>
              <input
                type="number"
                min={0}
                step="0.01"
                value={line.unitPrice}
                onChange={(e) => updateLine(line.key, { unitPrice: Number(e.target.value) || 0 })}
                className={inputClass}
              />
            </div>
            <div className="sm:col-span-1">
              <label className={labelClass}>Disc %</label>
              <input
                type="number"
                min={0}
                max={100}
                step="0.01"
                value={line.discountPercent}
                onChange={(e) =>
                  updateLine(line.key, {
                    discountPercent: Math.min(100, Math.max(0, Number(e.target.value) || 0)),
                  })
                }
                className={inputClass}
              />
            </div>
            <div className="flex items-end sm:col-span-1">
              <button
                type="button"
                onClick={() =>
                  setLines((prev) =>
                    prev.length === 1 ? [newLine()] : prev.filter((l) => l.key !== line.key),
                  )
                }
                className="h-9 w-full rounded-md border border-zinc-200 bg-white text-xs text-zinc-600 hover:bg-zinc-50"
              >
                Remove
              </button>
            </div>
          </div>
        ))}

        <div className="ml-auto max-w-xs space-y-1 text-sm">
          <div className="flex justify-between text-zinc-600">
            <span>Subtotal</span>
            <span>{totals.subtotal.toFixed(2)}</span>
          </div>
          <div className="flex justify-between text-zinc-600">
            <span>Discounts</span>
            <span>−{totals.discountTotal.toFixed(2)}</span>
          </div>
          <div className="flex justify-between text-zinc-600">
            <span>Tax ({taxRate}%)</span>
            <span>{totals.taxTotal.toFixed(2)}</span>
          </div>
          <div className="flex justify-between border-t border-zinc-200 pt-1 font-semibold text-zinc-900">
            <span>Total</span>
            <span>{totals.total.toFixed(2)}</span>
          </div>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className={labelClass} htmlFor="notes">
            Notes
          </label>
          <textarea
            id="notes"
            name="notes"
            rows={3}
            defaultValue={defaultValues?.notes ?? ""}
            className="w-full rounded-md border border-zinc-200 bg-white px-3 py-2 text-sm focus:border-zinc-400 focus:outline-none"
          />
        </div>
        <div>
          <label className={labelClass} htmlFor="internalNotes">
            Internal notes
          </label>
          <textarea
            id="internalNotes"
            name="internalNotes"
            rows={3}
            defaultValue={defaultValues?.internalNotes ?? ""}
            className="w-full rounded-md border border-zinc-200 bg-white px-3 py-2 text-sm focus:border-zinc-400 focus:outline-none"
          />
        </div>
      </div>

      <div className="flex gap-2">
        <button
          type="submit"
          disabled={saving}
          className={cn(buttonVariants({ size: "sm" }), "disabled:opacity-50")}
        >
          {saving ? "Saving…" : mode === "create" ? "Create order" : "Save changes"}
        </button>
        <button
          type="button"
          onClick={() => router.back()}
          className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
        >
          Cancel
        </button>
      </div>
    </form>
  );
}
