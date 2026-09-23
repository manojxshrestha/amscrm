"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CalendarPlus } from "lucide-react";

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

type StaffOption = { id: string; name: string };
type LeaveTypeOption = { id: string; name: string };

async function parseError(res: Response, fallback: string): Promise<string> {
  try {
    const json = await res.json();
    return json?.error?.message ?? fallback;
  } catch {
    return fallback;
  }
}

export function LeaveRequestForm({
  staff,
  leaveTypes,
  fixedStaffId,
}: {
  staff: StaffOption[];
  leaveTypes: LeaveTypeOption[];
  /** When set, the requester can only file for this staff member (self). */
  fixedStaffId?: string | null;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const selectableStaff = fixedStaffId
    ? staff.filter((s) => s.id === fixedStaffId)
    : staff;

  if (!open) {
    return (
      <Button type="button" size="sm" onClick={() => setOpen(true)}>
        <CalendarPlus className="h-4 w-4" aria-hidden="true" />
        Request leave
      </Button>
    );
  }

  if (leaveTypes.length === 0 || selectableStaff.length === 0) {
    return (
      <div className="rounded-lg border border-dashed border-zinc-300 bg-white px-4 py-4 text-sm text-zinc-500 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-400">
        {leaveTypes.length === 0
          ? "No active leave types are configured yet. Ask an administrator to add one."
          : "No staff profile is linked to your account, so you cannot request leave."}
        <button
          type="button"
          onClick={() => setOpen(false)}
          className={cn(buttonVariants({ variant: "outline", size: "sm" }), "ml-3")}
        >
          Close
        </button>
      </div>
    );
  }

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setSaving(true);

    const form = new FormData(e.currentTarget);
    const payload = {
      staffId: fixedStaffId ?? String(form.get("staffId") ?? ""),
      leaveTypeId: String(form.get("leaveTypeId") ?? ""),
      startDate: String(form.get("startDate") ?? ""),
      endDate: String(form.get("endDate") ?? ""),
      reason: String(form.get("reason") ?? "") || undefined,
    };

    try {
      const res = await fetch("/api/leave", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const message = await parseError(res, "Failed to submit leave request");
        setError(message);
        toast("destructive", "Could not submit request", message);
        setSaving(false);
        return;
      }
      toast("success", "Leave requested", "Your manager will review it shortly.");
      setOpen(false);
      setSaving(false);
      router.refresh();
    } catch {
      setError("Network error");
      toast("destructive", "Network error", "Try again in a moment.");
      setSaving(false);
    }
  }

  return (
    <Card className="w-full">
      <CardHeader className="pb-3">
        <CardTitle className="text-base">Request leave</CardTitle>
        <CardDescription>Submit dates for manager approval</CardDescription>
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
            {!fixedStaffId ? (
              <label className="block text-sm">
                <span className={labelClass}>Staff *</span>
                <select name="staffId" required className={selectClass} defaultValue="">
                  <option value="" disabled>
                    Select staff…
                  </option>
                  {selectableStaff.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </label>
            ) : null}
            <label className="block text-sm">
              <span className={labelClass}>Leave type *</span>
              <select name="leaveTypeId" required className={selectClass} defaultValue="">
                <option value="" disabled>
                  Select type…
                </option>
                {leaveTypes.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="block text-sm">
              <span className={labelClass}>From *</span>
              <input name="startDate" type="date" required className={inputClass} />
            </label>
            <label className="block text-sm">
              <span className={labelClass}>To *</span>
              <input name="endDate" type="date" required className={inputClass} />
            </label>
            <label className="block text-sm sm:col-span-2">
              <span className={labelClass}>Reason</span>
              <textarea name="reason" rows={3} className={textareaClass} />
            </label>
          </div>

          <div className="flex gap-2">
            <Button type="submit" size="sm" disabled={saving}>
              {saving ? "Submitting…" : "Submit request"}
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
