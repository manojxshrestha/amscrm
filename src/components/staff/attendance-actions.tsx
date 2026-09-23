"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CalendarCheck, Pencil } from "lucide-react";

import { Button, buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { inputClass, labelClass, selectClass, textareaClass } from "@/components/ui/form-controls";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/utils";
import { ATTENDANCE_STATUSES, ATTENDANCE_STATUS_LABELS } from "@/lib/staff/constants";

type StaffOption = { id: string; name: string };

type CorrectableRow = {
  id: string;
  date: string;
  checkIn: string | null;
  checkOut: string | null;
  status: string;
  notes: string | null;
};

async function parseError(res: Response, fallback: string): Promise<string> {
  try {
    const json = await res.json();
    return json?.error?.message ?? fallback;
  } catch {
    return fallback;
  }
}

function toIsoOrNull(local: string): string | null {
  if (!local) return null;
  const d = new Date(local);
  if (Number.isNaN(d.getTime())) return null;
  return d.toISOString();
}

function toDatetimeLocal(value: string | null): string {
  if (!value) return "";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function MarkAttendanceForm({ staff }: { staff: StaffOption[] }) {
  const router = useRouter();
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  if (staff.length === 0) return null;

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setSaving(true);

    const form = new FormData(e.currentTarget);
    const payload = {
      staffId: String(form.get("staffId") ?? ""),
      date: String(form.get("date") ?? ""),
      checkIn: toIsoOrNull(String(form.get("checkIn") ?? "")) ?? undefined,
      checkOut: toIsoOrNull(String(form.get("checkOut") ?? "")) ?? undefined,
      status: String(form.get("status") ?? "") || undefined,
      notes: String(form.get("notes") ?? "") || undefined,
    };

    try {
      const res = await fetch("/api/attendance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const message = await parseError(res, "Failed to mark attendance");
        setError(message);
        toast("destructive", "Could not mark attendance", message);
        setSaving(false);
        return;
      }
      toast("success", "Attendance saved", "Record is up to date.");
      setOpen(false);
      setSaving(false);
      router.refresh();
    } catch {
      setError("Network error");
      toast("destructive", "Network error", "Try again in a moment.");
      setSaving(false);
    }
  }

  if (!open) {
    return (
      <Button type="button" size="sm" onClick={() => setOpen(true)}>
        <CalendarCheck className="h-4 w-4" aria-hidden="true" />
        Mark attendance
      </Button>
    );
  }

  return (
    <Card className="w-full">
      <CardHeader className="pb-3">
        <CardTitle className="text-base">Mark attendance</CardTitle>
        <CardDescription>Create or update a daily record for a staff member</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={onSubmit} className="space-y-3">
          {error ? (
            <div
              role="alert"
              className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-300"
            >
              {error}
            </div>
          ) : null}

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block text-sm">
              <span className={labelClass}>Staff *</span>
              <select name="staffId" required className={selectClass} defaultValue="">
                <option value="" disabled>
                  Select staff…
                </option>
                {staff.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="block text-sm">
              <span className={labelClass}>Date *</span>
              <input name="date" type="date" required className={inputClass} />
            </label>
            <label className="block text-sm">
              <span className={labelClass}>Check-in</span>
              <input name="checkIn" type="datetime-local" className={inputClass} />
            </label>
            <label className="block text-sm">
              <span className={labelClass}>Check-out</span>
              <input name="checkOut" type="datetime-local" className={inputClass} />
            </label>
            <label className="block text-sm">
              <span className={labelClass}>Status</span>
              <select name="status" className={selectClass} defaultValue="present">
                {ATTENDANCE_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {ATTENDANCE_STATUS_LABELS[s]}
                  </option>
                ))}
              </select>
            </label>
            <label className="block text-sm sm:col-span-2">
              <span className={labelClass}>Notes</span>
              <textarea name="notes" rows={2} className={textareaClass} />
            </label>
          </div>

          <div className="flex gap-2">
            <Button type="submit" size="sm" disabled={saving}>
              {saving ? "Saving…" : "Save record"}
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={saving}
              onClick={() => {
                setOpen(false);
                setError(null);
              }}
            >
              Cancel
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}

export function CorrectAttendanceAction({ row }: { row: CorrectableRow }) {
  const router = useRouter();
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setSaving(true);

    const form = new FormData(e.currentTarget);
    const checkInRaw = String(form.get("checkIn") ?? "");
    const checkOutRaw = String(form.get("checkOut") ?? "");
    const payload = {
      checkIn: checkInRaw ? toIsoOrNull(checkInRaw) : null,
      checkOut: checkOutRaw ? toIsoOrNull(checkOutRaw) : null,
      status: String(form.get("status") ?? "") || undefined,
      notes: String(form.get("notes") ?? "") || undefined,
      reason: String(form.get("reason") ?? ""),
    };

    try {
      const res = await fetch(`/api/attendance/${row.id}/correct`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const message = await parseError(res, "Failed to correct attendance");
        setError(message);
        toast("destructive", "Correction failed", message);
        setSaving(false);
        return;
      }
      toast("success", "Attendance corrected", "Change was recorded in the audit log.");
      setOpen(false);
      setSaving(false);
      router.refresh();
    } catch {
      setError("Network error");
      toast("destructive", "Network error", "Try again in a moment.");
      setSaving(false);
    }
  }

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={cn(buttonVariants({ variant: "ghost", size: "sm" }), "h-8 px-2")}
        aria-label={`Correct attendance for ${row.date}`}
      >
        <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
        Correct
      </button>
    );
  }

  return (
    <div className="min-w-[16rem] rounded-md border border-zinc-200 bg-white p-3 text-left dark:border-zinc-700 dark:bg-zinc-900">
      <p className="mb-2 text-xs font-semibold text-zinc-700 dark:text-zinc-300">
        Correct {row.date}
      </p>
      <form onSubmit={onSubmit} className="space-y-2">
        {error ? (
          <div
            role="alert"
            className="rounded-md border border-red-200 bg-red-50 px-2 py-1.5 text-xs text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-300"
          >
            {error}
          </div>
        ) : null}
        <label className="block text-xs">
          <span className={labelClass}>Check-in</span>
          <input
            name="checkIn"
            type="datetime-local"
            defaultValue={toDatetimeLocal(row.checkIn)}
            className={inputClass}
          />
        </label>
        <label className="block text-xs">
          <span className={labelClass}>Check-out</span>
          <input
            name="checkOut"
            type="datetime-local"
            defaultValue={toDatetimeLocal(row.checkOut)}
            className={inputClass}
          />
        </label>
        <label className="block text-xs">
          <span className={labelClass}>Status</span>
          <select name="status" defaultValue={row.status} className={selectClass}>
            {ATTENDANCE_STATUSES.map((s) => (
              <option key={s} value={s}>
                {ATTENDANCE_STATUS_LABELS[s]}
              </option>
            ))}
          </select>
        </label>
        <label className="block text-xs">
          <span className={labelClass}>Notes</span>
          <textarea name="notes" rows={2} defaultValue={row.notes ?? ""} className={textareaClass} />
        </label>
        <label className="block text-xs">
          <span className={labelClass}>Reason *</span>
          <input
            name="reason"
            required
            maxLength={500}
            placeholder="Why is this correction needed?"
            className={inputClass}
          />
        </label>
        <div className="flex gap-2">
          <Button type="submit" size="sm" disabled={saving}>
            {saving ? "Saving…" : "Save"}
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={saving}
            onClick={() => {
              setOpen(false);
              setError(null);
            }}
          >
            Cancel
          </Button>
        </div>
      </form>
    </div>
  );
}
