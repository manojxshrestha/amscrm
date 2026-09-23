"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, X, Ban } from "lucide-react";

import { buttonVariants } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/utils";

async function parseError(res: Response, fallback: string): Promise<string> {
  try {
    const json = await res.json();
    return json?.error?.message ?? fallback;
  } catch {
    return fallback;
  }
}

export function LeaveRowActions({
  leaveId,
  status,
  canDecide = true,
}: {
  leaveId: string;
  status: string;
  /** Managers decide; employees may only cancel their own rows. */
  canDecide?: boolean;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<"approve" | "reject" | "cancel" | null>(null);

  const showDecide = canDecide && status === "pending";
  const canCancel = status === "pending" || status === "approved";
  if (!showDecide && !canCancel) {
    return <span className="text-xs text-zinc-400 dark:text-zinc-500">—</span>;
  }

  async function act(
    kind: "approve" | "reject" | "cancel",
    body: Record<string, unknown>,
    title: string,
  ) {
    setBusy(kind);
    setError(null);
    try {
      const res = await fetch(`/api/leave/${leaveId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!res.ok) {
        const message = await parseError(res, `Failed to ${kind} leave`);
        setError(message);
        toast("destructive", title, message);
        setBusy(null);
        return;
      }
      toast("success", title, "Leave status updated.");
      setBusy(null);
      router.refresh();
    } catch {
      setError("Network error");
      toast("destructive", "Network error", "Try again in a moment.");
      setBusy(null);
    }
  }

  function onApprove() {
    void act(
      "approve",
      { action: "decide", status: "approved" },
      "Leave approved",
    );
  }

  function onReject() {
    const notes = window.prompt("Rejection reason (optional):");
    if (notes === null) return;
    void act(
      "reject",
      { action: "decide", status: "rejected", decisionNotes: notes || undefined },
      "Leave rejected",
    );
  }

  function onCancel() {
    if (!window.confirm("Cancel this leave request?")) return;
    const reason = window.prompt("Cancel reason (optional):") ?? "";
    void act("cancel", { action: "cancel", reason: reason || undefined }, "Leave cancelled");
  }

  return (
    <div className="space-y-1">
      {error ? (
        <p role="alert" className="text-xs text-red-600 dark:text-red-400">
          {error}
        </p>
      ) : null}
      <div className="flex flex-wrap gap-1">
        {showDecide ? (
          <>
            <button
              type="button"
              disabled={busy !== null}
              onClick={onApprove}
              className={cn(
                buttonVariants({ variant: "outline", size: "sm" }),
                "h-7 px-2 text-emerald-700 hover:bg-emerald-50 disabled:opacity-50 dark:text-emerald-300 dark:hover:bg-emerald-950",
              )}
            >
              <Check className="h-3.5 w-3.5" aria-hidden="true" />
              {busy === "approve" ? "…" : "Approve"}
            </button>
            <button
              type="button"
              disabled={busy !== null}
              onClick={onReject}
              className={cn(
                buttonVariants({ variant: "outline", size: "sm" }),
                "h-7 px-2 text-red-700 hover:bg-red-50 disabled:opacity-50 dark:text-red-300 dark:hover:bg-red-950",
              )}
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
              {busy === "reject" ? "…" : "Reject"}
            </button>
          </>
        ) : null}
        {canCancel ? (
          <button
            type="button"
            disabled={busy !== null}
            onClick={onCancel}
            className={cn(
              buttonVariants({ variant: "ghost", size: "sm" }),
              "h-7 px-2 text-zinc-600 disabled:opacity-50 dark:text-zinc-300",
            )}
          >
            <Ban className="h-3.5 w-3.5" aria-hidden="true" />
            {busy === "cancel" ? "…" : "Cancel"}
          </button>
        ) : null}
      </div>
    </div>
  );
}
