"use client";

import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

export type SortOption = {
  value: string;
  label: string;
};

/**
 * Sort control for URL-driven list pages.
 * Pair with a sort field + order query params on the server.
 */
export function SortDropdown({
  options,
  value,
  order,
  onChange,
  className,
  label = "Sort by",
}: {
  options: SortOption[];
  value: string;
  order: "asc" | "desc";
  onChange: (sort: string, order: "asc" | "desc") => void;
  className?: string;
  label?: string;
}) {
  return (
    <div className={cn("flex items-center gap-1", className)}>
      <label htmlFor="sort-by" className="sr-only">
        {label}
      </label>
      <div className="relative">
        <select
          id="sort-by"
          value={value}
          onChange={(e) => onChange(e.target.value, order)}
          className="h-9 appearance-none rounded-md border border-zinc-200 bg-white py-0 pl-3 pr-8 text-sm text-zinc-800 focus:border-zinc-400 focus:outline-none dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
        >
          {options.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
        <ChevronDown
          className="pointer-events-none absolute right-2 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400"
          aria-hidden
        />
      </div>
      <button
        type="button"
        onClick={() => onChange(value, order === "asc" ? "desc" : "asc")}
        aria-label={order === "asc" ? "Sort descending" : "Sort ascending"}
        className="flex h-9 w-9 items-center justify-center rounded-md border border-zinc-200 bg-white text-zinc-600 transition-colors hover:bg-zinc-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-400 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800"
      >
        <span className="text-xs font-semibold" aria-hidden>
          {order === "asc" ? "↑" : "↓"}
        </span>
      </button>
    </div>
  );
}
