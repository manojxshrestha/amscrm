import { X } from "lucide-react";
import { cn } from "@/lib/utils";

export function Chip({
  label,
  onDelete,
  className,
}: {
  label: string;
  onDelete: () => void;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex h-8 max-w-full items-center gap-1 rounded-full border border-zinc-200 bg-zinc-50 py-0.5 pl-3 pr-1.5 text-xs font-medium text-zinc-700 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200",
        className,
      )}
    >
      <span className="truncate">{label}</span>
      <button
        type="button"
        onClick={onDelete}
        aria-label={`Remove filter ${label}`}
        className="ml-0.5 rounded-full p-0.5 text-zinc-400 transition-colors hover:bg-zinc-200 hover:text-zinc-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-400 dark:hover:bg-zinc-700 dark:hover:text-zinc-100"
      >
        <X className="h-3.5 w-3.5" />
      </button>
    </span>
  );
}

export function ChipRow({ children }: { children: React.ReactNode }) {
  if (!children) return null;
  return <div className="flex flex-wrap items-center gap-2">{children}</div>;
}
