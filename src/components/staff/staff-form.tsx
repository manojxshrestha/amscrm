"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { inputClass } from "@/components/ui/form-controls";

type Department = { id: string; name: string };

export function StaffForm({ departments }: { departments: Department[] }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setSaving(true);

    const form = new FormData(e.currentTarget);
    const payload = {
      userId: String(form.get("userId") ?? ""),
      employeeNumber: String(form.get("employeeNumber") ?? "") || undefined,
      firstName: String(form.get("firstName") ?? ""),
      lastName: String(form.get("lastName") ?? "") || undefined,
      departmentId: String(form.get("departmentId") ?? "") || undefined,
      position: String(form.get("position") ?? "") || undefined,
      employmentStatus: String(form.get("employmentStatus") ?? "active") || undefined,
      joiningDate: String(form.get("joiningDate") ?? "") || undefined,
      phone: String(form.get("phone") ?? "") || undefined,
      emergencyContact: String(form.get("emergencyContact") ?? "") || undefined,
      notes: String(form.get("notes") ?? "") || undefined,
    };

    try {
      const res = await fetch("/api/staff", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json?.error?.message ?? "Failed to create staff member");
        setSaving(false);
        return;
      }
      router.push(`/staff/${json.data.id}`);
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
        <label className="block space-y-1 text-sm">
          <span className="font-medium text-zinc-700 dark:text-zinc-300">User ID *</span>
          <input name="userId" required className={inputClass} placeholder="System user id" />
        </label>
        <label className="block space-y-1 text-sm">
          <span className="font-medium text-zinc-700 dark:text-zinc-300">Employee #</span>
          <input name="employeeNumber" className={inputClass} placeholder="EMP-001" />
        </label>
        <label className="block space-y-1 text-sm">
          <span className="font-medium text-zinc-700 dark:text-zinc-300">First name *</span>
          <input name="firstName" required className={inputClass} />
        </label>
        <label className="block space-y-1 text-sm">
          <span className="font-medium text-zinc-700 dark:text-zinc-300">Last name</span>
          <input name="lastName" className={inputClass} />
        </label>
        <label className="block space-y-1 text-sm">
          <span className="font-medium text-zinc-700 dark:text-zinc-300">Department</span>
          <select name="departmentId" className={inputClass} defaultValue="">
            <option value="">None</option>
            {departments.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </select>
        </label>
        <label className="block space-y-1 text-sm">
          <span className="font-medium text-zinc-700 dark:text-zinc-300">Position</span>
          <input name="position" className={inputClass} />
        </label>
        <label className="block space-y-1 text-sm">
          <span className="font-medium text-zinc-700 dark:text-zinc-300">Status</span>
          <select name="employmentStatus" className={inputClass} defaultValue="active">
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
            <option value="resigned">Resigned</option>
            <option value="suspended">Suspended</option>
          </select>
        </label>
        <label className="block space-y-1 text-sm">
          <span className="font-medium text-zinc-700 dark:text-zinc-300">Joining date</span>
          <input name="joiningDate" type="date" className={inputClass} />
        </label>
        <label className="block space-y-1 text-sm">
          <span className="font-medium text-zinc-700 dark:text-zinc-300">Phone</span>
          <input name="phone" className={inputClass} />
        </label>
        <label className="block space-y-1 text-sm">
          <span className="font-medium text-zinc-700 dark:text-zinc-300">Emergency contact</span>
          <input name="emergencyContact" className={inputClass} />
        </label>
      </div>

      <label className="block space-y-1 text-sm">
        <span className="font-medium text-zinc-700 dark:text-zinc-300">Notes</span>
        <textarea name="notes" rows={3} className={cn(inputClass, "h-auto py-2")} />
      </label>

      <div className="flex gap-2">
        <button
          type="submit"
          disabled={saving}
          className={cn(buttonVariants({ size: "sm" }), "disabled:opacity-50")}
        >
          {saving ? "Saving…" : "Create staff member"}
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
