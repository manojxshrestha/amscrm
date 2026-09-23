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
import { LEAD_PRIORITIES, LEAD_SOURCES, LEAD_STATUSES, statusLabel } from "@/lib/leads/constants";
import { inputClass, labelClassSm } from "@/components/ui/form-controls";

export function LeadForm() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setLoading(true);

    const form = new FormData(e.currentTarget);
    const payload = {
      title: String(form.get("title") ?? ""),
      status: String(form.get("status") ?? "new"),
      source: form.get("source") ? String(form.get("source")) : null,
      priority: String(form.get("priority") ?? "medium"),
      contactName: form.get("contactName") ? String(form.get("contactName")) : null,
      email: form.get("email") ? String(form.get("email")) : null,
      phone: form.get("phone") ? String(form.get("phone")) : null,
      company: form.get("company") ? String(form.get("company")) : null,
      requirementNotes: form.get("requirementNotes")
        ? String(form.get("requirementNotes"))
        : null,
      notes: form.get("notes") ? String(form.get("notes")) : null,
      followUpAt: form.get("followUpAt") ? new Date(String(form.get("followUpAt"))).toISOString() : null,
    };

    try {
      const res = await fetch("/api/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json?.error?.message ?? "Could not create lead");
        return;
      }
      router.push(`/leads/${json.data.id}`);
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
        <CardTitle>New lead</CardTitle>
        <CardDescription>Capture an enquiry or manually created lead.</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2 sm:col-span-2">
              <label htmlFor="title" className={labelClassSm}>
                Title <span className="text-red-500">*</span>
              </label>
              <input id="title" name="title" required minLength={2} maxLength={200} className={inputClass} placeholder="Custom carton boxes enquiry" />
            </div>

            <div className="space-y-2">
              <label htmlFor="status" className={labelClassSm}>Status</label>
              <select id="status" name="status" defaultValue="new" className={inputClass}>
                {LEAD_STATUSES.map((s) => (
                  <option key={s} value={s}>{statusLabel(s)}</option>
                ))}
              </select>
            </div>

            <div className="space-y-2">
              <label htmlFor="priority" className={labelClassSm}>Priority</label>
              <select id="priority" name="priority" defaultValue="medium" className={inputClass}>
                {LEAD_PRIORITIES.map((p) => (
                  <option key={p} value={p} className="capitalize">{p}</option>
                ))}
              </select>
            </div>

            <div className="space-y-2">
              <label htmlFor="source" className={labelClassSm}>Source</label>
              <select id="source" name="source" defaultValue="" className={inputClass}>
                <option value="">—</option>
                {LEAD_SOURCES.map((s) => (
                  <option key={s} value={s}>{s.replace(/_/g, " ")}</option>
                ))}
              </select>
            </div>

            <div className="space-y-2">
              <label htmlFor="followUpAt" className={labelClassSm}>Follow-up date</label>
              <input id="followUpAt" name="followUpAt" type="datetime-local" className={inputClass} />
            </div>

            <div className="space-y-2">
              <label htmlFor="contactName" className={labelClassSm}>Contact name</label>
              <input id="contactName" name="contactName" maxLength={200} className={inputClass} />
            </div>

            <div className="space-y-2">
              <label htmlFor="company" className={labelClassSm}>Company</label>
              <input id="company" name="company" maxLength={200} className={inputClass} />
            </div>

            <div className="space-y-2">
              <label htmlFor="email" className={labelClassSm}>Email</label>
              <input id="email" name="email" type="email" maxLength={254} className={inputClass} />
            </div>

            <div className="space-y-2">
              <label htmlFor="phone" className={labelClassSm}>Phone</label>
              <input id="phone" name="phone" maxLength={50} className={inputClass} />
            </div>

            <div className="space-y-2 sm:col-span-2">
              <label htmlFor="requirementNotes" className={labelClassSm}>
                Packaging requirement
              </label>
              <textarea
                id="requirementNotes"
                name="requirementNotes"
                rows={3}
                maxLength={5000}
                className={inputClass}
                placeholder="Dimensions, material, quantity, printing…"
              />
            </div>

            <div className="space-y-2 sm:col-span-2">
              <label htmlFor="notes" className={labelClassSm}>Internal notes</label>
              <textarea id="notes" name="notes" rows={2} maxLength={5000} className={inputClass} />
            </div>
          </div>

          {error ? (
            <p role="alert" className="text-sm text-red-600">{error}</p>
          ) : null}

          <div className="flex gap-2">
            <Button type="submit" disabled={loading}>
              {loading ? "Creating…" : "Create lead"}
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
