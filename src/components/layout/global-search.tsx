"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Search, X } from "lucide-react";
import { Button } from "@/components/ui/button";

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
  const inputRef = useRef<HTMLInputElement>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const close = useCallback(() => {
    setOpen(false);
    setHighlight(-1);
    setQ("");
    setHits([]);
    setError(null);
    setLoading(false);
  }, []);

  const openPalette = useCallback(() => {
    setOpen(true);
    requestAnimationFrame(() => {
      inputRef.current?.focus();
      inputRef.current?.select();
    });
  }, []);

  useEffect(() => {
    function onFocusSearch() {
      openPalette();
    }
    document.addEventListener("global-focus-search", onFocusSearch);
    return () => document.removeEventListener("global-focus-search", onFocusSearch);
  }, [openPalette]);

  useEffect(() => {
    if (!open) return;

    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") {
        e.preventDefault();
        close();
      }
    }

    document.addEventListener("keydown", onKey, { capture: true });
    return () => document.removeEventListener("keydown", onKey, { capture: true });
  }, [open, close]);

  function onChange(e: React.ChangeEvent<HTMLInputElement>) {
    const value = e.target.value;
    setQ(value);
    if (value.trim().length < 2) {
      if (debounceRef.current) clearTimeout(debounceRef.current);
      abortRef.current?.abort();
      setHits([]);
      setError(null);
      setLoading(false);
      setHighlight(-1);
    } else {
      setLoading(true);
    }
  }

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
        const res = await fetch(`/api/search?q=${encodeURIComponent(trimmed)}&limit=20`, {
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
        setHighlight(json.data.hits.length > 0 ? 0 : -1);
      } catch (err) {
        if ((err as Error).name !== "AbortError") {
          setError("Search failed");
          setHits([]);
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }, 200);

    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [q, open]);

  function onKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "ArrowDown" && hits.length > 0) {
      e.preventDefault();
      setHighlight((h) => (h + 1) % hits.length);
    } else if (e.key === "ArrowUp" && hits.length > 0) {
      e.preventDefault();
      setHighlight((h) => (h <= 0 ? hits.length - 1 : h - 1));
    } else if (e.key === "Enter") {
      e.preventDefault();
      const hit = hits[highlight >= 0 ? highlight : 0];
      if (hit) {
        close();
        router.push(hit.href);
      }
    } else if (e.key === "Escape") {
      e.preventDefault();
      close();
    }
  }

  return (
    <>
      <Button
        variant="outline"
        size="sm"
        className="hidden h-8 gap-2 px-2 text-zinc-500 md:inline-flex dark:text-zinc-400"
        onClick={openPalette}
        aria-label="Open search"
        data-testid="global-search-trigger"
      >
        <Search className="h-3.5 w-3.5" />
        <span>Search…</span>
        <kbd className="ml-1 rounded border border-zinc-200 bg-zinc-50 px-1 text-[10px] font-medium text-zinc-500 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-400">
          Ctrl K
        </kbd>
      </Button>

      <Button
        variant="ghost"
        size="icon"
        className="md:hidden"
        onClick={openPalette}
        aria-label="Open search"
        data-testid="global-search-trigger-mobile"
      >
        <Search className="h-4 w-4" />
      </Button>

      {open ? (
        <div
          className="fixed inset-0 z-[100] flex items-start justify-center bg-zinc-950/50 px-4 pt-[12vh] backdrop-blur-sm"
          role="presentation"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) close();
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Search"
            className="w-full max-w-2xl overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-2xl dark:border-zinc-700 dark:bg-zinc-900"
          >
            <div className="flex items-center gap-3 border-b border-zinc-200 px-4 dark:border-zinc-700">
              <Search className="h-4 w-4 shrink-0 text-zinc-400" aria-hidden="true" />
              <input
                ref={inputRef}
                type="search"
                role="combobox"
                aria-expanded={hits.length > 0}
                aria-controls="global-search-listbox"
                aria-autocomplete="list"
                aria-label="Search leads, customers, products, quotations, orders, tasks, tickets"
                placeholder="Search leads, customers, orders…"
                value={q}
                onChange={onChange}
                onKeyDown={onKeyDown}
                className="h-12 w-full bg-transparent text-sm text-zinc-900 placeholder:text-zinc-400 focus:outline-none dark:text-zinc-100 dark:placeholder:text-zinc-500"
                autoFocus
              />
              {loading ? (
                <span aria-live="polite" className="text-xs text-zinc-400">
                  …
                </span>
              ) : null}
              <Button
                variant="ghost"
                size="icon"
                className="h-7 w-7 shrink-0"
                onClick={close}
                aria-label="Close search"
              >
                <X className="h-4 w-4" />
              </Button>
            </div>

            <div className="max-h-[min(60vh,480px)] overflow-y-auto">
              {error ? (
                <p className="px-4 py-6 text-sm text-red-600 dark:text-red-400">{error}</p>
              ) : q.trim().length < 2 ? (
                <p className="px-4 py-6 text-sm text-zinc-500 dark:text-zinc-400">
                  Type at least 2 characters to search across the CRM.
                </p>
              ) : hits.length === 0 && !loading ? (
                <p className="px-4 py-6 text-sm text-zinc-500 dark:text-zinc-400">No results</p>
              ) : (
                <ul
                  id="global-search-listbox"
                  role="listbox"
                  aria-label="Search results"
                  className="py-1"
                >
                  {hits.map((hit, i) => (
                    <li
                      key={`${hit.type}-${hit.id}`}
                      role="option"
                      aria-selected={i === highlight}
                    >
                      <Link
                        href={hit.href}
                        onClick={close}
                        onMouseEnter={() => setHighlight(i)}
                        className={`flex items-center justify-between gap-3 px-4 py-2.5 text-sm ${
                          i === highlight
                            ? "bg-zinc-100 dark:bg-zinc-800"
                            : "hover:bg-zinc-50 dark:hover:bg-zinc-800"
                        }`}
                      >
                        <span className="min-w-0">
                          <span className="block truncate font-medium text-zinc-900 dark:text-zinc-100">
                            {hit.title}
                          </span>
                          {hit.subtitle ? (
                            <span className="block truncate text-xs text-zinc-500 dark:text-zinc-400">
                              {hit.subtitle}
                            </span>
                          ) : null}
                        </span>
                        <span className="shrink-0 text-[10px] uppercase tracking-wide text-zinc-400 dark:text-zinc-500">
                          {TYPE_LABELS[hit.type] ?? hit.type}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="flex items-center justify-between border-t border-zinc-200 px-4 py-2 text-[11px] text-zinc-400 dark:border-zinc-700 dark:text-zinc-500">
              <span>
                <kbd className="rounded border border-zinc-200 bg-zinc-50 px-1 dark:border-zinc-700 dark:bg-zinc-800">
                  ↑↓
                </kbd>{" "}
                navigate
                <span className="mx-2">·</span>
                <kbd className="rounded border border-zinc-200 bg-zinc-50 px-1 dark:border-zinc-700 dark:bg-zinc-800">
                  Enter
                </kbd>{" "}
                open
                <span className="mx-2">·</span>
                <kbd className="rounded border border-zinc-200 bg-zinc-50 px-1 dark:border-zinc-700 dark:bg-zinc-800">
                  Esc
                </kbd>{" "}
                close
              </span>
              <span>{hits.length > 0 ? `${hits.length} results` : ""}</span>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
