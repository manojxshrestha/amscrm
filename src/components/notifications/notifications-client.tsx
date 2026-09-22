"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { Button } from "@/components/ui/button";

export function NotificationsClient({ unreadCount }: { unreadCount: number }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function markAllRead() {
    setBusy(true);
    try {
      const res = await fetch("/api/notifications/read-all", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({}),
      });
      if (res.ok) {
        router.refresh();
      }
    } finally {
      setBusy(false);
    }
  }

  if (unreadCount === 0) return null;

  return (
    <Button variant="outline" size="sm" onClick={markAllRead} disabled={busy}>
      {busy ? "Marking…" : "Mark all read"}
    </Button>
  );
}
