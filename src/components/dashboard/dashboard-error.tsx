"use client";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export function DashboardError({ error, reset }: { error: Error; reset: () => void }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Could not load dashboard</CardTitle>
        <CardDescription>
          Something went wrong while loading your widgets. Try again.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {error.message ? (
          <p className="font-mono text-xs text-zinc-500 dark:text-zinc-400">{error.message}</p>
        ) : null}
        <Button onClick={reset} variant="outline" size="sm">
          Retry
        </Button>
      </CardContent>
    </Card>
  );
}
