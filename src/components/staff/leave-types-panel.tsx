"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";

import { Button, buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { inputClass, labelClass, selectClass } from "@/components/ui/form-controls";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/utils";
import { LEAVE_PAY_TYPES } from "@/lib/staff/constants";

type LeaveTypeRow = {
  id: string;
  name: string;
  payType: string;
  defaultDays: number | null;
  isActive: boolean;
  requestCount?: number;
};

async function parseError(res: Response, fallback: string): Promise<string> {
  try {
    const json = await res.json();
    return json?.error?.message ?? fallback;
  } catch {
    return fallback;
  }
}

export function LeaveTypesPanel({ types }: { types: LeaveTypeRow[] }) {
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
    const defaultDaysRaw = String(form.get("defaultDays") ?? "");
    const payload = {
      name: String(form.get("name") ?? ""),
      payType: String(form.get("payType") ?? "paid"),
      defaultDays: defaultDaysRaw === "" ? null : Number(defaultDaysRaw),
      isActive: true,
    };

    try {
      const res = await fetch("/api/leave-types", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const message = await parseError(res, "Failed to create leave type");
        setError(message);
        toast("destructive", "Could not create leave type", message);
        setSaving(false);
        return;
      }
      toast("success", "Leave type created", payload.name);
      setOpen(false);
      setSaving(false);
      router.refresh();
    } catch {
      setError("Network error");
      toast("destructive", "Network error", "Try again in a moment.");
      setSaving(false);
    }
  }

  async function toggleActive(type: LeaveTypeRow) {
    try {
      const res = await fetch(`/api/leave-types/${type.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: !type.isActive }),
      });
      if (!res.ok) {
        const message = await parseError(res, "Failed to update leave type");
        toast("destructive", "Update failed", message);
        return;
      }
      toast(
        "success",
        type.isActive ? "Leave type deactivated" : "Leave type activated",
        type.name,
      );
      router.refresh();
    } catch {
      toast("destructive", "Network error", "Try again in a moment.");
    }
  }

  return (
    <Card>
      <CardHeader className="flex-row items-start justify-between space-y-0">
        <div>
          <CardTitle className="text-base">Leave types</CardTitle>
          <CardDescription>Paid and unpaid categories available to staff</CardDescription>
        </div>
        <Button type="button" size="sm" onClick={() => setOpen((v) => !v)}>
          <Plus className="h-4 w-4" aria-hidden="true" />
          {open ? "Hide" : "Add type"}
        </Button>
      </CardHeader>
      <CardContent className="space-y-4">
        {open ? (
          <form onSubmit={onSubmit} className="space-y-3 rounded-md border border-zinc-200 p-3 dark:border-zinc-700">
            {error ? (
              <div
                role="alert"
                className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-300"
              >
                {error}
              </div>
            ) : null}
            <div className="grid gap-3 sm:grid-cols-3">
              <label className="block text-sm">
                <span className={labelClass}>Name *</span>
                <input name="name" required maxLength={100} className={inputClass} placeholder="Annual" />
              </label>
              <label className="block text-sm">
                <span className={labelClass}>Pay type</span>
                <select name="payType" className={selectClass} defaultValue="paid">
                  {LEAVE_PAY_TYPES.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block text-sm">
                <span className={labelClass}>Default days</span>
                <input
                  name="defaultDays"
                  type="number"
                  min={0}
                  max={365}
                  className={inputClass}
                  placeholder="e.g. 20"
                />
              </label>
            </div>
            <div className="flex gap-2">
              <Button type="submit" size="sm" disabled={saving}>
                {saving ? "Saving…" : "Create"}
              </Button>
              <Button type="button" size="sm" variant="outline" disabled={saving} onClick={() => setOpen(false)}>
                Cancel
              </Button>
            </div>
          </form>
        ) : null}

        {types.length === 0 ? (
          <p className="text-sm text-zinc-500 dark:text-zinc-400">No leave types yet.</p>
        ) : (
          <ul className="divide-y divide-zinc-100 dark:divide-zinc-800">
            {types.map((t) => (
              <li key={t.id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-medium text-zinc-900 dark:text-zinc-100">{t.name}</span>
                  <Badge variant="outline" className="text-xs capitalize">
                    {t.payType}
                  </Badge>
                  {!t.isActive ? (
                    <Badge variant="outline" className="border-zinc-200 bg-zinc-50 text-zinc-500 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-400">
                      Inactive
                    </Badge>
                  ) : null}
                  {t.defaultDays != null ? (
                    <span className="text-xs text-zinc-500 dark:text-zinc-400">
                      {t.defaultDays}d default
                    </span>
                  ) : null}
                  {typeof t.requestCount === "number" ? (
                    <span className="text-xs text-zinc-400 dark:text-zinc-500">
                      {t.requestCount} request{t.requestCount === 1 ? "" : "s"}
                    </span>
                  ) : null}
                </div>
                <button
                  type="button"
                  onClick={() => toggleActive(t)}
                  className={cn(buttonVariants({ variant: "ghost", size: "sm" }), "h-7 px-2 text-xs")}
                >
                  {t.isActive ? "Deactivate" : "Activate"}
                </button>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
