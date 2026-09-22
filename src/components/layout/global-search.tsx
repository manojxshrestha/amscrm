"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";

type SearchHit = {
  type: string;
  id: string;
  title: string;
  subtitle: string | null;
  status: string | null;
  href: string;
  updatedAt: string;
};

type SearchResponse = {
  success: boolean;
  data?: {
    query: string;
    hits: SearchHit[];
    counts: Record<string, number>;
  };
  error?: { message: string };
};

const TYPE_LABELS: Record<string, string> = {
  lead: "Lead",
  customer: "Customer",
  product: "Product",
  quotation: "Quotation",
  order: "Order",
  task: "Task",
  ticket: "Ticket",
};

export function GlobalSearch() {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [hits, setHits] = useState<SearchHit[]>([]);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [highlight, setHighlight] = useState(-1);
  const containerRef = useRef<HTMLDivElement>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const close = useCallback(() => {
    setOpen(false);
    setHighlight(-1);
  }, []);

  useEffect(() => {
    function onClickOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        close();
      }
    }
    document.addEventListener("mousedown", onClickOutside);
    return () => document.removeEventListener("mousedown", onClickOutside);
  }, [close]);

  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    abortRef.current?.abort();

    const trimmed = q.trim();
    if (trimmed.length < 2) {
      return;
    }

    debounceRef.current = setTimeout(async () => {
      const controller = new AbortController();
      abortRef.current = controller;
      try {
        const res = await fetch(`/api/search?q=${encodeURIComponent(trimmed)}&limit=5`, {
          signal: controller.signal,
          headers: { accept: "application/json" },
        });
        const json = (await res.json()) as SearchResponse;
        if (!res.ok || !json.success || !json.data) {
          setError(json.error?.message ?? "Search failed");
          setHits([]);
          return;
        }
        setError(null);
        setHits(json.data.hits);
        setOpen(true);
        setHighlight(-1);
      } catch (err) {
        if ((err as Error).name !== "AbortError") {
          setError("Search failed");
          setHits([]);
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }, 250);

    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [q]);

  function onChange(e: React.ChangeEvent<HTMLInputElement>) {
    const value = e.target.value;
    setQ(value);
    if (value.trim().length < 2) {
      if (debounceRef.current) clearTimeout(debounceRef.current);
      abortRef.current?.abort();
      setHits([]);
      setError(null);
      setLoading(false);
      close();
    } else {
      setLoading(true);
    }
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (!open || hits.length === 0) {
      if (e.key === "Escape") close();
      return;
    }
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setHighlight((h) => (h + 1) % hits.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setHighlight((h) => (h <= 0 ? hits.length - 1 : h - 1));
    } else if (e.key === "Enter") {
      e.preventDefault();
      const hit = hits[highlight >= 0 ? highlight : 0];
      if (hit) {
        close();
        setQ("");
        router.push(hit.href);
      }
    } else if (e.key === "Escape") {
      close();
    }
  }

  return (
    <div ref={containerRef} className="relative w-56 md:w-72">
      <label htmlFor="global-search" className="sr-only">
        Search
      </label>
      <input
        id="global-search"
        type="search"
        role="combobox"
        aria-expanded={open && hits.length > 0}
        aria-controls="global-search-listbox"
        aria-autocomplete="list"
        placeholder="Search…"
        value={q}
        onChange={onChange}
        onKeyDown={onKeyDown}
        onFocus={() => {
          if (hits.length > 0) setOpen(true);
        }}
        className="h-9 w-full rounded-md border border-zinc-200 bg-white px-3 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-zinc-400 focus:outline-none focus:ring-1 focus:ring-zinc-300"
      />
      {loading ? (
        <span
          aria-live="polite"
          className="absolute right-2 top-1/2 -translate-y-1/2 text-xs text-zinc-400"
        >
          …
        </span>
      ) : null}
      {open && (error || hits.length > 0) ? (
        <div className="absolute left-0 right-0 top-full z-50 mt-1 overflow-hidden rounded-md border border-zinc-200 bg-white shadow-lg">
          {error ? (
            <p className="px-3 py-2 text-sm text-red-600">{error}</p>
          ) : hits.length === 0 ? (
            <p className="px-3 py-2 text-sm text-zinc-500">No results</p>
          ) : (
            <ul id="global-search-listbox" role="listbox" className="max-h-80 overflow-y-auto py-1">
              {hits.map((hit, i) => (
                <li key={`${hit.type}-${hit.id}`} role="option" aria-selected={i === highlight}>
                  <Link
                    href={hit.href}
                    onClick={() => {
                      close();
                      setQ("");
                    }}
                    className={`flex items-center justify-between gap-2 px-3 py-2 text-sm ${
                      i === highlight ? "bg-zinc-100" : "hover:bg-zinc-50"
                    }`}
                  >
                    <span className="min-w-0">
                      <span className="block truncate font-medium text-zinc-900">{hit.title}</span>
                      {hit.subtitle ? (
                        <span className="block truncate text-xs text-zinc-500">{hit.subtitle}</span>
                      ) : null}
                    </span>
                    <span className="shrink-0 text-[10px] uppercase tracking-wide text-zinc-400">
                      {TYPE_LABELS[hit.type] ?? hit.type}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : null}
    </div>
  );
}
