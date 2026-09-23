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
import { CUSTOMER_STATUSES, statusLabel } from "@/lib/customers/constants";
import { CustomerStatusBadge } from "@/components/customers/badges";
import { inputClass } from "@/components/ui/form-controls";

type Customer = {
  id: string;
  status: string;
  assignedToId: string | null;
  assignedTo?: { id: string; name: string | null; email: string } | null;
  billingAddressLine1: string | null;
  billingCity: string | null;
  billingPostalCode: string | null;
  billingCountry: string | null;
  deliveryAddressLine1: string | null;
  deliveryCity: string | null;
  deliveryPostalCode: string | null;
  deliveryCountry: string | null;
};

type Contact = {
  id: string;
  firstName: string;
  lastName: string | null;
  email: string | null;
  phone: string | null;
  role: string | null;
  isPrimary: boolean;
};

type Activity = {
  id: string;
  type: string;
  title: string;
  description: string | null;
  createdAt: string;
  user?: { name: string | null; email: string } | null;
};

type LeadRef = {
  id: string;
  title: string;
  status: string;
  priority: string;
  createdAt: string;
};

type Props = {
  customer: Customer;
  contacts: Contact[];
  activities: Activity[];
  leads: LeadRef[];
};

async function api(path: string, method: string, body?: unknown) {
  const res = await fetch(path, {
    method,
    headers: { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const json = await res.json();
  if (!res.ok) {
    throw new Error(json?.error?.message ?? "Request failed");
  }
  return json.data;
}

function formatAddress(
  line1: string | null,
  city: string | null,
  postal: string | null,
  country: string | null,
): string | null {
  const parts = [line1, [postal, city].filter(Boolean).join(" "), country].filter(Boolean);
  return parts.length ? parts.join(", ") : null;
}

export function CustomerDetailPanels({ customer, contacts, activities, leads }: Props) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function changeStatus(status: string) {
    setBusy(true);
    setError(null);
    try {
      await api(`/api/customers/${customer.id}/status`, "POST", { status });
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed");
    } finally {
      setBusy(false);
    }
  }

  async function addNote(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const form = e.currentTarget;
    const title = String(new FormData(form).get("noteTitle") ?? "").trim();
    const description = String(new FormData(form).get("noteBody") ?? "").trim();
    if (!title) return;
    try {
      await api(`/api/customers/${customer.id}/activities`, "POST", {
        type: "note",
        title,
        description: description || null,
      });
      form.reset();
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed");
    } finally {
      setBusy(false);
    }
  }

  async function addContact(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const form = e.currentTarget;
    const fd = new FormData(form);
    try {
      await api(`/api/customers/${customer.id}/contacts`, "POST", {
        firstName: String(fd.get("cFirst") ?? ""),
        lastName: fd.get("cLast") ? String(fd.get("cLast")) : null,
        email: fd.get("cEmail") ? String(fd.get("cEmail")) : null,
        phone: fd.get("cPhone") ? String(fd.get("cPhone")) : null,
        role: fd.get("cRole") ? String(fd.get("cRole")) : null,
        isPrimary: fd.get("cPrimary") === "on",
      });
      form.reset();
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed");
    } finally {
      setBusy(false);
    }
  }

  async function removeContact(id: string) {
    if (!window.confirm("Remove this contact?")) return;
    setBusy(true);
    setError(null);
    try {
      await api(`/api/contacts/${id}`, "DELETE");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed");
    } finally {
      setBusy(false);
    }
  }

  const billing = formatAddress(
    customer.billingAddressLine1,
    customer.billingCity,
    customer.billingPostalCode,
    customer.billingCountry,
  );
  const delivery = formatAddress(
    customer.deliveryAddressLine1,
    customer.deliveryCity,
    customer.deliveryPostalCode,
    customer.deliveryCountry,
  );

  return (
    <div className="grid gap-4 lg:grid-cols-3">
      <div className="space-y-4 lg:col-span-2">
        <Card>
          <CardHeader>
            <div className="flex flex-wrap items-center gap-2">
              <CustomerStatusBadge status={customer.status} />
            </div>
            <CardDescription>Change account status</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-2">
            {CUSTOMER_STATUSES.map((s) => (
              <Button
                key={s}
                size="sm"
                variant={s === customer.status ? "default" : "outline"}
                disabled={busy || s === customer.status}
                onClick={() => changeStatus(s)}
              >
                {statusLabel(s)}
              </Button>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Contacts</CardTitle>
            <CardDescription>{contacts.length} contact{contacts.length === 1 ? "" : "s"}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <ul className="space-y-2">
              {contacts.length === 0 ? (
                <li className="text-sm text-zinc-500 dark:text-zinc-400">No contacts yet.</li>
              ) : (
                contacts.map((c) => (
                  <li key={c.id} className="flex items-start justify-between gap-2 rounded-md border border-zinc-200 p-2 dark:border-zinc-700">
                    <div>
                      <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
                        {c.firstName} {c.lastName}
                        {c.isPrimary ? (
                          <span className="ml-2 rounded-full bg-zinc-100 px-2 py-0.5 text-xs text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
                            Primary
                          </span>
                        ) : null}
                      </p>
                      <p className="text-xs text-zinc-500 dark:text-zinc-400">
                        {[c.role, c.email, c.phone].filter(Boolean).join(" · ") || "—"}
                      </p>
                    </div>
                    <Button
                      size="sm"
                      variant="ghost"
                      disabled={busy}
                      onClick={() => removeContact(c.id)}
                      aria-label={`Remove ${c.firstName}`}
                    >
                      Remove
                    </Button>
                  </li>
                ))
              )}
            </ul>

            <form onSubmit={addContact} className="space-y-2 border-t border-zinc-100 pt-3">
              <p className="text-sm font-medium text-zinc-700 dark:text-zinc-300">Add contact</p>
              <div className="grid grid-cols-2 gap-2">
                <input name="cFirst" required maxLength={100} placeholder="First name *" className={inputClass} />
                <input name="cLast" maxLength={100} placeholder="Last name" className={inputClass} />
                <input name="cEmail" type="email" maxLength={254} placeholder="Email" className={inputClass} />
                <input name="cPhone" maxLength={50} placeholder="Phone" className={inputClass} />
                <input name="cRole" maxLength={100} placeholder="Role (e.g. Buyer)" className={inputClass} />
                <label className="flex items-center gap-2 text-sm text-zinc-600 dark:text-zinc-400">
                  <input name="cPrimary" type="checkbox" className="h-4 w-4 rounded border-zinc-300" />
                  Primary
                </label>
              </div>
              <Button type="submit" size="sm" disabled={busy}>
                Add contact
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Timeline</CardTitle>
            <CardDescription>Activity history is retained</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <form onSubmit={addNote} className="space-y-2">
              <input name="noteTitle" required maxLength={200} placeholder="Note title" className={inputClass} />
              <textarea name="noteBody" rows={2} maxLength={5000} placeholder="Details (optional)" className={inputClass} />
              <Button type="submit" size="sm" disabled={busy}>
                Add note
              </Button>
            </form>

            <ul className="space-y-3">
              {activities.length === 0 ? (
                <li className="text-sm text-zinc-500 dark:text-zinc-400">No activity yet.</li>
              ) : (
                activities.map((a) => (
                  <li key={a.id} className="border-l-2 border-zinc-200 pl-3 dark:border-zinc-700">
                    <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100">{a.title}</p>
                    {a.description ? (
                      <p className="text-sm text-zinc-600 dark:text-zinc-400">{a.description}</p>
                    ) : null}
                    <p className="text-xs text-zinc-400">
                      {a.type} · {new Date(a.createdAt).toLocaleString("en-GB")}
                      {a.user ? ` · ${a.user.name ?? a.user.email}` : ""}
                    </p>
                  </li>
                ))
              )}
            </ul>
          </CardContent>
        </Card>
      </div>

      <div className="space-y-4">
        <Card>
          <CardHeader>
            <CardTitle>Addresses</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm text-zinc-600 dark:text-zinc-400">
            <div>
              <p className="font-medium text-zinc-800">Billing</p>
              <p>{billing ?? "—"}</p>
            </div>
            <div>
              <p className="font-medium text-zinc-800">Delivery</p>
              <p>{delivery ?? "—"}</p>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Related leads</CardTitle>
            <CardDescription>{leads.length} lead{leads.length === 1 ? "" : "s"}</CardDescription>
          </CardHeader>
          <CardContent>
            <ul className="space-y-2">
              {leads.length === 0 ? (
                <li className="text-sm text-zinc-500 dark:text-zinc-400">No linked leads.</li>
              ) : (
                leads.map((l) => (
                  <li key={l.id}>
                    <a href={`/leads/${l.id}`} className="text-sm font-medium text-zinc-900 dark:text-zinc-100 hover:underline">
                      {l.title}
                    </a>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400">
                      {l.status} · {l.priority}
                    </p>
                  </li>
                ))
              )}
            </ul>
          </CardContent>
        </Card>

        {error ? (
          <p role="alert" className="text-sm text-red-600">
            {error}
          </p>
        ) : null}
      </div>
    </div>
  );
}
