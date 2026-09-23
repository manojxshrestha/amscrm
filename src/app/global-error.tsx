"use client";

import { useEffect } from "react";
import { Button } from "@/components/ui/button";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <html lang="en">
      <body className="flex min-h-screen items-center justify-center bg-zinc-50 p-6 dark:bg-zinc-950">
        <div className="w-full max-w-md rounded-lg border border-zinc-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
          <h1 className="text-lg font-semibold text-zinc-900 dark:text-zinc-100">Something went wrong</h1>
          <p className="mt-2 text-sm text-zinc-500 dark:text-zinc-400">
            An unexpected error occurred. Try again, or contact support if it persists.
          </p>
          {error.digest ? (
            <p className="mt-2 font-mono text-xs text-zinc-400">Ref: {error.digest}</p>
          ) : null}
          <Button onClick={reset} className="mt-4">
            Try again
          </Button>
        </div>
      </body>
    </html>
  );
}
