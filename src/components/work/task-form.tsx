"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { inputClass } from "@/components/ui/form-controls";
import { TASK_PRIORITIES, TASK_STATUSES } from "@/lib/tasks/constants";

const statusLabels: Record<string, string> = {
  todo: "To do",
  in_progress: "In progress",
  blocked: "Blocked",
  completed: "Completed",
  cancelled: "Cancelled",
};

const priorityLabels: Record<string, string> = {
  low: "Low",
  medium: "Medium",
  high: "High",
  urgent: "Urgent",
};

type Option = { id: string; label: string };

export function TaskForm({
  users,
  customers,
  initial,
  mode = "create",
  taskId,
}: {
  users: Option[];
  customers: Option[];
  initial?: {
    title?: string;
    description?: string;
    status?: string;
    priority?: string;
    dueDate?: string;
    assignedToId?: string;
    customerId?: string;
  };
  mode?: "create" | "edit";
  taskId?: string;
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
      title: String(form.get("title") ?? ""),
      description: String(form.get("description") ?? "") || undefined,
      status: String(form.get("status") ?? "todo"),
      priority: String(form.get("priority") ?? "medium"),
      dueDate: String(form.get("dueDate") ?? "") || undefined,
      assignedToId: String(form.get("assignedToId") ?? "") || undefined,
      customerId: String(form.get("customerId") ?? "") || undefined,
    };

    try {
      const res = await fetch(mode === "create" ? "/api/tasks" : `/api/tasks/${taskId}`, {
        method: mode === "create" ? "POST" : "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json?.error?.message ?? "Failed to save task");
        setSaving(false);
        return;
      }
      router.push(`/tasks/${json.data.id}`);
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
          <span className="font-medium text-zinc-700 dark:text-zinc-300">Title *</span>
          <input name="title" required defaultValue={initial?.title ?? ""} className={inputClass} />
        </label>
        <label className="block space-y-1 text-sm">
          <span className="font-medium text-zinc-700 dark:text-zinc-300">Status</span>
          <select name="status" defaultValue={initial?.status ?? "todo"} className={inputClass} disabled={mode === "edit"}>
            {TASK_STATUSES.map((s) => (
              <option key={s} value={s}>
                {statusLabels[s]}
              </option>
            ))}
          </select>
          {mode === "edit" ? (
            <span className="block text-xs text-zinc-500">Status changes from the task detail page.</span>
          ) : null}
        </label>
        <label className="block space-y-1 text-sm">
          <span className="font-medium text-zinc-700 dark:text-zinc-300">Priority</span>
          <select name="priority" defaultValue={initial?.priority ?? "medium"} className={inputClass}>
            {TASK_PRIORITIES.map((p) => (
              <option key={p} value={p}>
                {priorityLabels[p]}
              </option>
            ))}
          </select>
        </label>
        <label className="block space-y-1 text-sm">
          <span className="font-medium text-zinc-700 dark:text-zinc-300">Due date</span>
          <input name="dueDate" type="date" defaultValue={initial?.dueDate ?? ""} className={inputClass} />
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

      <div className="flex gap-2">
        <button
          type="submit"
          disabled={saving}
          className={cn(buttonVariants({ size: "sm" }), "disabled:opacity-50")}
        >
          {saving ? "Saving…" : mode === "create" ? "Create task" : "Save changes"}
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
