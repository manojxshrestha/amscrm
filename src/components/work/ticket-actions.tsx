"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function TicketActions({
  ticketId,
  nextStatuses,
}: {
  ticketId: string;
  nextStatuses: { value: string; label: string }[];
}) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState("");
  const [resolution, setResolution] = useState("");

  async function changeStatus() {
    if (!status) return;
    setError(null);
    setSaving(true);
    try {
      const res = await fetch(`/api/tickets/${ticketId}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status, resolution: resolution || undefined }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json?.error?.message ?? "Failed to change status");
        setSaving(false);
        return;
      }
      router.refresh();
      setStatus("");
      setResolution("");
      setSaving(false);
    } catch {
      setError("Network error");
      setSaving(false);
    }
  }

  async function deleteTicket() {
    if (!window.confirm("Delete this ticket? This cannot be undone.")) return;
    setError(null);
    setSaving(true);
    try {
      const res = await fetch(`/api/tickets/${ticketId}`, { method: "DELETE" });
      if (!res.ok) {
        const json = await res.json();
        setError(json?.error?.message ?? "Failed to delete ticket");
        setSaving(false);
        return;
      }
      router.push("/tickets");
      router.refresh();
    } catch {
      setError("Network error");
      setSaving(false);
    }
  }

  const needsResolution = status === "resolved" || status === "closed";

  return (
    <section className="rounded-lg border border-zinc-200 bg-white p-4 text-sm dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100">
      <h3 className="mb-3 text-sm font-semibold text-zinc-900 dark:text-zinc-100">Actions</h3>
      {error ? (
        <div className="mb-3 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-300">
          {error}
        </div>
      ) : null}
      {nextStatuses.length > 0 ? (
        <div className="space-y-2">
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            className="h-9 w-full rounded-md border border-zinc-200 bg-white px-2 text-sm dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
          >
            <option value="">Change status to…</option>
            {nextStatuses.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </select>
          {needsResolution ? (
            <textarea
              value={resolution}
              onChange={(e) => setResolution(e.target.value)}
              rows={3}
              placeholder="Resolution notes (optional)"
              className="w-full rounded-md border border-zinc-200 bg-white px-3 py-2 text-sm focus:border-zinc-400 focus:outline-none dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
            />
          ) : null}
          <button
            type="button"
            onClick={changeStatus}
            disabled={saving || !status}
            className={cn(buttonVariants({ size: "sm", variant: "secondary" }), "w-full disabled:opacity-50")}
          >
            {saving ? "Saving…" : "Update status"}
          </button>
        </div>
      ) : null}
      <button
        type="button"
        onClick={deleteTicket}
        disabled={saving}
        className={cn(buttonVariants({ size: "sm", variant: "destructive" }), "mt-3 w-full disabled:opacity-50")}
      >
        Delete ticket
      </button>
    </section>
  );
}
