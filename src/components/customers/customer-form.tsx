"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { CUSTOMER_STATUSES, CUSTOMER_TYPES, statusLabel } from "@/lib/customers/constants";

const inputClass =
  "w-full rounded-md border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-zinc-400 focus:outline-none focus:ring-1 focus:ring-zinc-400";

export function CustomerForm() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setLoading(true);

    const form = new FormData(e.currentTarget);
    const payload = {
      name: String(form.get("name") ?? ""),
      type: String(form.get("type") ?? "company"),
      status: String(form.get("status") ?? "active"),
      email: form.get("email") ? String(form.get("email")) : null,
      phone: form.get("phone") ? String(form.get("phone")) : null,
      website: form.get("website") ? String(form.get("website")) : null,
      taxId: form.get("taxId") ? String(form.get("taxId")) : null,
      industry: form.get("industry") ? String(form.get("industry")) : null,
      notes: form.get("notes") ? String(form.get("notes")) : null,
      billing: {
        addressLine1: form.get("billingLine1") ? String(form.get("billingLine1")) : null,
        city: form.get("billingCity") ? String(form.get("billingCity")) : null,
        postalCode: form.get("billingPostalCode") ? String(form.get("billingPostalCode")) : null,
        country: form.get("billingCountry") ? String(form.get("billingCountry")) : null,
      },
      delivery: {
        addressLine1: form.get("deliveryLine1") ? String(form.get("deliveryLine1")) : null,
        city: form.get("deliveryCity") ? String(form.get("deliveryCity")) : null,
        postalCode: form.get("deliveryPostalCode") ? String(form.get("deliveryPostalCode")) : null,
        country: form.get("deliveryCountry") ? String(form.get("deliveryCountry")) : null,
      },
    };

    try {
      const res = await fetch("/api/customers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json?.error?.message ?? "Could not create customer");
        return;
      }
      router.push(`/customers/${json.data.id}`);
      router.refresh();
    } catch {
      setError("Network error — try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>New customer</CardTitle>
        <CardDescription>A company or individual account with contacts and history.</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2 sm:col-span-2">
              <label htmlFor="name" className="text-sm font-medium text-zinc-700">
                Name <span className="text-red-500">*</span>
              </label>
              <input
                id="name"
                name="name"
                required
                minLength={2}
                maxLength={200}
                className={inputClass}
                placeholder="Acme Foods Ltd"
              />
            </div>

            <div className="space-y-2">
              <label htmlFor="type" className="text-sm font-medium text-zinc-700">
                Type
              </label>
              <select id="type" name="type" defaultValue="company" className={inputClass}>
                {CUSTOMER_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t === "company" ? "Company" : "Individual"}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-2">
              <label htmlFor="status" className="text-sm font-medium text-zinc-700">
                Status
              </label>
              <select id="status" name="status" defaultValue="active" className={inputClass}>
                {CUSTOMER_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {statusLabel(s)}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-2">
              <label htmlFor="email" className="text-sm font-medium text-zinc-700">
                Email
              </label>
              <input id="email" name="email" type="email" maxLength={254} className={inputClass} />
            </div>

            <div className="space-y-2">
              <label htmlFor="phone" className="text-sm font-medium text-zinc-700">
                Phone
              </label>
              <input id="phone" name="phone" maxLength={50} className={inputClass} />
            </div>

            <div className="space-y-2">
              <label htmlFor="website" className="text-sm font-medium text-zinc-700">
                Website
              </label>
              <input id="website" name="website" maxLength={200} className={inputClass} />
            </div>

            <div className="space-y-2">
              <label htmlFor="taxId" className="text-sm font-medium text-zinc-700">
                Tax ID / VAT
              </label>
              <input id="taxId" name="taxId" maxLength={50} className={inputClass} />
            </div>

            <div className="space-y-2">
              <label htmlFor="industry" className="text-sm font-medium text-zinc-700">
                Industry
              </label>
              <input id="industry" name="industry" maxLength={100} className={inputClass} />
            </div>

            <fieldset className="space-y-2 sm:col-span-2 rounded-md border border-zinc-200 p-3">
              <legend className="px-1 text-sm font-medium text-zinc-700">Billing address</legend>
              <div className="grid gap-3 sm:grid-cols-2">
                <input name="billingLine1" maxLength={200} placeholder="Address line" className={inputClass} />
                <input name="billingCity" maxLength={100} placeholder="City" className={inputClass} />
                <input name="billingPostalCode" maxLength={20} placeholder="Postal code" className={inputClass} />
                <input name="billingCountry" maxLength={100} placeholder="Country" className={inputClass} />
              </div>
            </fieldset>

            <fieldset className="space-y-2 sm:col-span-2 rounded-md border border-zinc-200 p-3">
              <legend className="px-1 text-sm font-medium text-zinc-700">Delivery address</legend>
              <div className="grid gap-3 sm:grid-cols-2">
                <input name="deliveryLine1" maxLength={200} placeholder="Address line" className={inputClass} />
                <input name="deliveryCity" maxLength={100} placeholder="City" className={inputClass} />
                <input name="deliveryPostalCode" maxLength={20} placeholder="Postal code" className={inputClass} />
                <input name="deliveryCountry" maxLength={100} placeholder="Country" className={inputClass} />
              </div>
            </fieldset>

            <div className="space-y-2 sm:col-span-2">
              <label htmlFor="notes" className="text-sm font-medium text-zinc-700">
                Internal notes
              </label>
              <textarea id="notes" name="notes" rows={3} maxLength={5000} className={inputClass} />
            </div>
          </div>

          {error ? (
            <p role="alert" className="text-sm text-red-600">
              {error}
            </p>
          ) : null}

          <div className="flex gap-2">
            <Button type="submit" disabled={loading}>
              {loading ? "Creating…" : "Create customer"}
            </Button>
            <Button type="button" variant="outline" onClick={() => router.back()}>
              Cancel
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
