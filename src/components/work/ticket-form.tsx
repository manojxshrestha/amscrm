"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { inputClass } from "@/components/ui/form-controls";
import { TICKET_PRIORITIES, TICKET_SOURCES } from "@/lib/tickets/constants";

const priorityLabels: Record<string, string> = {
  low: "Low",
  medium: "Medium",
  high: "High",
  urgent: "Urgent",
};

const sourceLabels: Record<string, string> = {
  internal: "Internal",
  customer: "Customer",
};

type Option = { id: string; label: string };

export function TicketForm({
  users,
  customers,
  initial,
  mode = "create",
  ticketId,
}: {
  users: Option[];
  customers: Option[];
  initial?: {
    subject?: string;
    description?: string;
    priority?: string;
    source?: string;
    assignedToId?: string;
    customerId?: string;
    internalNotes?: string;
  };
  mode?: "create" | "edit";
  ticketId?: string;
}) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setSaving(true);

    const form = new FormData(e.currentTarget);
    const payload = {
      subject: String(form.get("subject") ?? ""),
      description: String(form.get("description") ?? "") || undefined,
      priority: String(form.get("priority") ?? "medium"),
      source: String(form.get("source") ?? "internal"),
      assignedToId: String(form.get("assignedToId") ?? "") || undefined,
      customerId: String(form.get("customerId") ?? "") || undefined,
      internalNotes: String(form.get("internalNotes") ?? "") || undefined,
    };

    try {
      const res = await fetch(mode === "create" ? "/api/tickets" : `/api/tickets/${ticketId}`, {
        method: mode === "create" ? "POST" : "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json?.error?.message ?? "Failed to save ticket");
        setSaving(false);
        return;
      }
      router.push(`/tickets/${json.data.id}`);
      router.refresh();
    } catch {
      setError("Network error");
      setSaving(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="max-w-2xl space-y-4">
      {error ? (
        <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-300">
          {error}
        </div>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block space-y-1 text-sm sm:col-span-2">
          <span className="font-medium text-zinc-700 dark:text-zinc-300">Subject *</span>
          <input name="subject" required defaultValue={initial?.subject ?? ""} className={inputClass} />
        </label>
        <label className="block space-y-1 text-sm">
          <span className="font-medium text-zinc-700 dark:text-zinc-300">Priority</span>
          <select name="priority" defaultValue={initial?.priority ?? "medium"} className={inputClass}>
            {TICKET_PRIORITIES.map((p) => (
              <option key={p} value={p}>
                {priorityLabels[p]}
              </option>
            ))}
          </select>
        </label>
        <label className="block space-y-1 text-sm">
          <span className="font-medium text-zinc-700 dark:text-zinc-300">Source</span>
          <select
            name="source"
            defaultValue={initial?.source ?? "internal"}
            className={inputClass}
            disabled={mode === "edit"}
          >
            {TICKET_SOURCES.map((s) => (
              <option key={s} value={s}>
                {sourceLabels[s]}
              </option>
            ))}
          </select>
        </label>
        <label className="block space-y-1 text-sm">
          <span className="font-medium text-zinc-700 dark:text-zinc-300">Assignee</span>
          <select name="assignedToId" defaultValue={initial?.assignedToId ?? ""} className={inputClass}>
            <option value="">Unassigned</option>
            {users.map((u) => (
              <option key={u.id} value={u.id}>
                {u.label}
              </option>
            ))}
          </select>
        </label>
        <label className="block space-y-1 text-sm">
          <span className="font-medium text-zinc-700 dark:text-zinc-300">Customer</span>
          <select name="customerId" defaultValue={initial?.customerId ?? ""} className={inputClass}>
            <option value="">None</option>
            {customers.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      <label className="block space-y-1 text-sm">
        <span className="font-medium text-zinc-700 dark:text-zinc-300">Description</span>
        <textarea
          name="description"
          rows={4}
          defaultValue={initial?.description ?? ""}
          className={cn(inputClass, "h-auto py-2")}
        />
      </label>

      <label className="block space-y-1 text-sm">
        <span className="font-medium text-zinc-700 dark:text-zinc-300">Internal notes</span>
        <textarea
          name="internalNotes"
          rows={3}
          defaultValue={initial?.internalNotes ?? ""}
          className={cn(inputClass, "h-auto py-2")}
        />
      </label>

      <div className="flex gap-2">
        <button
          type="submit"
          disabled={saving}
          className={cn(buttonVariants({ size: "sm" }), "disabled:opacity-50")}
        >
          {saving ? "Saving…" : mode === "create" ? "Create ticket" : "Save changes"}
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
