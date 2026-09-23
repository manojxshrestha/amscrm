import { useCallback, useState } from "react";

type Filters<T> = {
  [P in keyof T]?: T[P];
};

export type SortingState = {
  id: string;
  desc: boolean;
} | null;

/**
 * Client-side table state: sorting, search, pagination, filters.
 * Pair with `applyTableState` helpers or drive URL params from list pages.
 */
export function useTable<T extends Record<string, unknown>>(initialFilters: T) {
  const [sorting, setSorting] = useState<SortingState>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [currentPage, setCurrentPage] = useState(0);
  const [itemsPerPage, setItemsPerPage] = useState(10);
  const [filters, setFilters] = useState<Filters<T>>(initialFilters as Filters<T>);
  const [rowSelection, setRowSelection] = useState<Record<string, boolean>>({});

  const setFilter = useCallback(<K extends keyof T>(key: K, value: T[K]) => {
    setFilters((prev) => ({ ...prev, [key]: value }));
    setCurrentPage(0);
  }, []);

  const clearFilter = useCallback((key: keyof T) => {
    setFilters((prev) => {
      const next = { ...prev };
      delete next[key];
      return next;
    });
  }, []);

  const resetFilters = useCallback(() => {
    setFilters(initialFilters as Filters<T>);
    setSearchQuery("");
    setCurrentPage(0);
    setSorting(null);
    setRowSelection({});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const nextPage = useCallback(() => setCurrentPage((p) => p + 1), []);
  const prevPage = useCallback(() => setCurrentPage((p) => Math.max(0, p - 1)), []);
  const goToPage = useCallback((page: number) => setCurrentPage(Math.max(0, page)), []);

  const toggleRow = useCallback((id: string, selected?: boolean) => {
    setRowSelection((prev) => {
      const next = { ...prev };
      const shouldSelect = selected ?? !next[id];
      if (shouldSelect) next[id] = true;
      else delete next[id];
      return next;
    });
  }, []);

  const toggleAllRows = useCallback((ids: string[], selected: boolean) => {
    setRowSelection((prev) => {
      const next = { ...prev };
      for (const id of ids) {
        if (selected) next[id] = true;
        else delete next[id];
      }
      return next;
    });
  }, []);

  const clearSelection = useCallback(() => setRowSelection({}), []);

  const selectedIds = Object.keys(rowSelection);

  return {
    sorting,
    setSorting,
    searchQuery,
    setSearchQuery,
    currentPage,
    setCurrentPage,
    itemsPerPage,
    setItemsPerPage,
    filters,
    setFilters,
    setFilter,
    clearFilter,
    resetFilters,
    nextPage,
    prevPage,
    goToPage,
    rowSelection,
    toggleRow,
    toggleAllRows,
    clearSelection,
    selectedIds,
  };
}

/**
 * Sort + filter + paginate a plain array for client tables.
 */
export function applyTableState<T extends Record<string, unknown>>(
  data: T[],
  opts: {
    searchQuery?: string;
    searchKeys?: (keyof T & string)[];
    filters?: Partial<Record<keyof T, unknown>>;
    sorting?: SortingState;
    currentPage?: number;
    itemsPerPage?: number;
  },
): { rows: T[]; total: number; pageCount: number } {
  const {
    searchQuery = "",
    searchKeys,
    filters,
    sorting,
    currentPage = 0,
    itemsPerPage = 10,
  } = opts;

  let rows = data;

  const q = searchQuery.trim().toLowerCase();
  if (q && searchKeys?.length) {
    rows = rows.filter((row) =>
      searchKeys.some((key) => String(row[key] ?? "").toLowerCase().includes(q)),
    );
  }

  if (filters) {
    for (const [key, value] of Object.entries(filters)) {
      if (value === undefined || value === null || value === "" || value === "all") continue;
      rows = rows.filter((row) => String(row[key] ?? "") === String(value));
    }
  }

  if (sorting) {
    const { id, desc } = sorting;
    rows = [...rows].sort((a, b) => {
      const av = a[id];
      const bv = b[id];
      if (av == null && bv == null) return 0;
      if (av == null) return 1;
      if (bv == null) return -1;
      if (typeof av === "number" && typeof bv === "number") {
        return desc ? bv - av : av - bv;
      }
      const cmp = String(av).localeCompare(String(bv));
      return desc ? -cmp : cmp;
    });
  }

  const total = rows.length;
  const pageCount = Math.max(1, Math.ceil(total / itemsPerPage));
  const start = currentPage * itemsPerPage;
  const pageRows = rows.slice(start, start + itemsPerPage);

  return { rows: pageRows, total, pageCount };
}
