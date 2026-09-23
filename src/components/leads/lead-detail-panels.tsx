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
import { LEAD_STATUSES, statusLabel, FOLLOW_UP_TYPES } from "@/lib/leads/constants";
import { LeadStatusBadge, PriorityBadge } from "@/components/leads/badges";

import { inputClass } from "@/components/ui/form-controls";

type Lead = {
  id: string;
  status: string;
  priority: string;
  assignedToId: string | null;
  assignedTo?: { id: string; name: string | null; email: string } | null;
  followUpAt: string | Date | null;
};

type Activity = {
  id: string;
  type: string;
  title: string;
  description: string | null;
  createdAt: string;
  user?: { name: string | null; email: string } | null;
};

type FollowUp = {
  id: string;
  type: string;
  title: string;
  status: string;
  dueDate: string;
  dueTime: string | null;
  notes: string | null;
  leadId: string | null;
};

type Props = {
  lead: Lead;
  activities: Activity[];
  followUps: FollowUp[];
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

export function LeadDetailPanels({ lead, activities, followUps }: Props) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function changeStatus(status: string) {
    setBusy(true);
    setError(null);
    try {
      const reason = status === "lost" ? window.prompt("Lost reason (optional)") ?? "" : "";
      await api(`/api/leads/${lead.id}/status`, "POST", { status, reason });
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
      await api(`/api/leads/${lead.id}/activities`, "POST", {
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

  async function scheduleFollowUp(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const form = e.currentTarget;
    const fd = new FormData(form);
    try {
      await api("/api/follow-ups", "POST", {
        type: String(fd.get("fuType") ?? "lead_followup"),
        title: String(fd.get("fuTitle") ?? ""),
        notes: fd.get("fuNotes") ? String(fd.get("fuNotes")) : null,
        dueDate: new Date(String(fd.get("fuDate"))).toISOString(),
        dueTime: fd.get("fuTime") ? String(fd.get("fuTime")) : null,
        leadId: lead.id,
      });
      form.reset();
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed");
    } finally {
      setBusy(false);
    }
  }

  async function completeFollowUp(id: string) {
    setBusy(true);
    setError(null);
    try {
      await api(`/api/follow-ups/${id}/complete`, "POST");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed");
    } finally {
      setBusy(false);
    }
  }

  const pendingFollowUps = followUps.filter((f) => f.status === "pending");

  return (
    <div className="grid gap-4 lg:grid-cols-3">
      <div className="space-y-4 lg:col-span-2">
        <Card>
          <CardHeader>
            <div className="flex flex-wrap items-center gap-2">
              <LeadStatusBadge status={lead.status} />
              <PriorityBadge priority={lead.priority} />
            </div>
            <CardDescription>Move through the pipeline</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-2">
            {LEAD_STATUSES.map((s) => (
              <Button
                key={s}
                size="sm"
                variant={s === lead.status ? "default" : "outline"}
                disabled={busy || s === lead.status}
                onClick={() => changeStatus(s)}
              >
                {statusLabel(s)}
              </Button>
            ))}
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
              <Button type="submit" size="sm" disabled={busy}>Add note</Button>
            </form>

            <ul className="space-y-3">
              {activities.length === 0 ? (
                <li className="text-sm text-zinc-500">No activity yet.</li>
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
            <CardTitle>Follow-ups</CardTitle>
            <CardDescription>{pendingFollowUps.length} pending</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <ul className="space-y-2">
              {followUps.length === 0 ? (
                <li className="text-sm text-zinc-500">No follow-ups scheduled.</li>
              ) : (
                followUps.map((f) => (
                  <li key={f.id} className="rounded-md border border-zinc-200 p-2 dark:border-zinc-700">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100">{f.title}</p>
                        <p className="text-xs text-zinc-500">
                          {f.type} · {new Date(f.dueDate).toLocaleDateString("en-GB")}
                          {f.dueTime ? ` ${f.dueTime}` : ""} · {f.status}
                        </p>
                      </div>
                      {f.status === "pending" ? (
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={busy}
                          onClick={() => completeFollowUp(f.id)}
                        >
                          Done
                        </Button>
                      ) : null}
                    </div>
                  </li>
                ))
              )}
            </ul>

            <form onSubmit={scheduleFollowUp} className="border-t border-zinc-100 pt-3 dark:border-zinc-800">
              <p className="text-sm font-medium text-zinc-700 dark:text-zinc-300">Schedule follow-up</p>
              <input name="fuTitle" required minLength={2} maxLength={200} placeholder="Title" className={inputClass} />
              <select name="fuType" defaultValue="lead_followup" className={inputClass}>
                {FOLLOW_UP_TYPES.map((t) => (
                  <option key={t} value={t}>{t.replace(/_/g, " ")}</option>
                ))}
              </select>
              <div className="grid grid-cols-2 gap-2">
                <input name="fuDate" type="date" required className={inputClass} />
                <input name="fuTime" type="time" className={inputClass} />
              </div>
              <textarea name="fuNotes" rows={2} maxLength={2000} placeholder="Notes" className={inputClass} />
              <Button type="submit" size="sm" disabled={busy}>Schedule</Button>
            </form>
          </CardContent>
        </Card>

        {error ? (
          <p role="alert" className="text-sm text-red-600">{error}</p>
        ) : null}
      </div>
    </div>
  );
}
