"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Clock, LogIn, LogOut } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { AttendanceStatusBadge, formatStaffTime } from "@/components/staff/badges";
import { useToast } from "@/components/ui/toast";
import type { MyAttendanceToday } from "@/lib/staff/schemas";

async function parseError(res: Response, fallback: string): Promise<string> {
  try {
    const json = await res.json();
    return json?.error?.message ?? fallback;
  } catch {
    return fallback;
  }
}

export function CheckInOutCard({ initial }: { initial: MyAttendanceToday }) {
  const router = useRouter();
  const { toast } = useToast();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (!initial.hasStaffProfile) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Clock className="h-4 w-4" aria-hidden="true" />
            Today&apos;s attendance
          </CardTitle>
          <CardDescription>Check in when you arrive · check out when you leave</CardDescription>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            No staff profile is linked to your account. Ask HR to create one so you can
            record attendance.
          </p>
        </CardContent>
      </Card>
    );
  }

  async function punch(action: "in" | "out") {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/attendance/me", {
        method: action === "in" ? "POST" : "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      if (!res.ok) {
        const message = await parseError(
          res,
          action === "in" ? "Check-in failed" : "Check-out failed",
        );
        setError(message);
        toast("destructive", action === "in" ? "Check-in failed" : "Check-out failed", message);
        return;
      }
      toast(
        "success",
        action === "in" ? "Checked in" : "Checked out",
        action === "in"
          ? `In at ${formatStaffTime(new Date())}`
          : `Out at ${formatStaffTime(new Date())}`,
      );
      router.refresh();
    } catch {
      setError("Network error");
      toast("destructive", "Network error", "Try again in a moment.");
    } finally {
      setBusy(false);
    }
  }

  const statusLine = [
    initial.checkIn ? `In ${formatStaffTime(initial.checkIn)}` : null,
    initial.checkOut ? `Out ${formatStaffTime(initial.checkOut)}` : null,
    initial.workMinutes != null ? `${initial.workMinutes}m` : null,
    initial.lateMinutes != null && initial.lateMinutes > 0
      ? `${initial.lateMinutes}m late`
      : null,
    initial.earlyLeaveMinutes != null && initial.earlyLeaveMinutes > 0
      ? `${initial.earlyLeaveMinutes}m early`
      : null,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Clock className="h-4 w-4" aria-hidden="true" />
          Today&apos;s attendance
        </CardTitle>
        <CardDescription>
          {initial.staffName ? `${initial.staffName} · ` : ""}
          {initial.date}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {error ? (
          <div
            role="alert"
            className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-300"
          >
            {error}
          </div>
        ) : null}

        <div className="flex flex-wrap items-center gap-3 text-sm">
          {initial.status ? (
            <AttendanceStatusBadge status={initial.status} />
          ) : (
            <span className="text-zinc-500 dark:text-zinc-400">Not checked in yet</span>
          )}
          {statusLine ? (
            <span className="text-zinc-600 dark:text-zinc-300">{statusLine}</span>
          ) : null}
        </div>

        <div className="flex flex-wrap gap-2">
          {initial.canCheckIn ? (
            <Button
              type="button"
              size="sm"
              disabled={busy}
              onClick={() => punch("in")}
            >
              <LogIn className="h-4 w-4" aria-hidden="true" />
              {busy ? "Working…" : "Check in"}
            </Button>
          ) : null}
          {initial.canCheckOut ? (
            <Button
              type="button"
              size="sm"
              variant="secondary"
              disabled={busy}
              onClick={() => punch("out")}
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
              {busy ? "Working…" : "Check out"}
            </Button>
          ) : null}
          {initial.isComplete ? (
            <p className="text-sm text-zinc-500 dark:text-zinc-400">
              You&apos;re checked out for today.
            </p>
          ) : null}
        </div>
      </CardContent>
    </Card>
  );
}
