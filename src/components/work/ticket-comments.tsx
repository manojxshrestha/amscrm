"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type Comment = {
  id: string;
  body: string;
  isInternal: boolean;
  userName: string;
  createdAt: string;
};

export function TicketComments({
  ticketId,
  initialComments,
}: {
  ticketId: string;
  initialComments: Comment[];
}) {
  const router = useRouter();
  const [comments, setComments] = useState(initialComments);
  const [body, setBody] = useState("");
  const [isInternal, setIsInternal] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function addComment(e: React.FormEvent) {
    e.preventDefault();
    if (!body.trim()) return;
    setError(null);
    setSaving(true);
    try {
      const res = await fetch(`/api/tickets/${ticketId}/comments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body, isInternal }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json?.error?.message ?? "Failed to add comment");
        setSaving(false);
        return;
      }
      setComments(
        (Array.isArray(json.data) ? json.data : []).map(
          (c: { id: string; body: string; isInternal: boolean; user?: { name?: string; email?: string }; createdAt: string }) => ({
            id: c.id,
            body: c.body,
            isInternal: c.isInternal,
            userName: c.user?.name ?? c.user?.email ?? "Unknown",
            createdAt: c.createdAt,
          }),
        ),
      );
      setBody("");
      setSaving(false);
      router.refresh();
    } catch {
      setError("Network error");
      setSaving(false);
    }
  }

  return (
    <div className="mt-3 space-y-4">
      {error ? (
        <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-300">{error}</div>
      ) : null}

      <form onSubmit={addComment} className="space-y-2">
        <textarea
          value={body}
          onChange={(e) => setBody(e.target.value)}
          rows={3}
          placeholder="Add a comment…"
          className="w-full rounded-md border border-zinc-200 bg-white px-3 py-2 text-sm focus:border-zinc-400 focus:outline-none dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
        />
        <label className="flex items-center gap-2 text-sm text-zinc-600 dark:text-zinc-400">
          <input
            type="checkbox"
            checked={isInternal}
            onChange={(e) => setIsInternal(e.target.checked)}
            className="h-4 w-4 rounded border-zinc-300"
          />
          Internal note (not visible to customer)
        </label>
        <button
          type="submit"
          disabled={saving || !body.trim()}
          className={cn(buttonVariants({ size: "sm" }), "disabled:opacity-50")}
        >
          {saving ? "Posting…" : "Post comment"}
        </button>
      </form>

      {comments.length === 0 ? (
        <p className="text-sm text-zinc-500">No comments yet.</p>
      ) : (
        <ul className="space-y-3">
          {comments.map((c) => (
            <li
              key={c.id}
              className={cn(
                "rounded-md border px-3 py-2",
                c.isInternal
                  ? "border-amber-200 bg-amber-50 dark:border-amber-900 dark:bg-amber-950"
                  : "border-zinc-100 bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-800/60",
              )}
            >
              <div className="flex items-center justify-between text-xs text-zinc-500">
                <span className="font-medium text-zinc-700 dark:text-zinc-300">
                  {c.userName}
                  {c.isInternal ? <span className="ml-2 text-amber-700">Internal</span> : null}
                </span>
                <span>{new Date(c.createdAt).toLocaleString("en-GB")}</span>
              </div>
              <p className="mt-1 whitespace-pre-wrap text-sm text-zinc-800">{c.body}</p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
