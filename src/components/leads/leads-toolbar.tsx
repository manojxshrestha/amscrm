"use client";

import { useRouter } from "next/navigation";
import { Chip, ChipRow } from "@/components/ui/chip";
import { SortDropdown, type SortOption } from "@/components/ui/sort-dropdown";

type FilterKey = "q" | "status" | "priority";

type ActiveFilter = {
  key: FilterKey;
  label: string;
};

function buildPath(
  base: Record<string, string | undefined>,
  patch: Record<string, string | undefined>,
): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries({ ...base, ...patch })) {
    if (value) params.set(key, value);
  }
  const qs = params.toString();
  return qs ? `/leads?${qs}` : "/leads";
}

export function LeadsToolbar({
  sortOptions,
  sort,
  order,
  baseQuery,
  activeFilters,
}: {
  sortOptions: SortOption[];
  sort: string;
  order: "asc" | "desc";
  baseQuery: { q?: string; status?: string; priority?: string };
  activeFilters: ActiveFilter[];
}) {
  const router = useRouter();

  const go = (patch: Record<string, string | undefined>) => {
    router.push(buildPath(baseQuery, patch));
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-end gap-2">
        <SortDropdown
          options={sortOptions}
          value={sort}
          order={order}
          onChange={(nextSort, nextOrder) => {
            go({ sort: nextSort, order: nextOrder, page: undefined });
          }}
        />
      </div>

      {activeFilters.length > 0 ? (
        <ChipRow>
          {activeFilters.map((f) => (
            <Chip
              key={f.key}
              label={f.label}
              onDelete={() => {
                go({ [f.key]: "", page: undefined });
              }}
            />
          ))}
          <button
            type="button"
            onClick={() => {
              router.push("/leads");
            }}
            className="text-xs text-zinc-500 underline-offset-2 hover:underline dark:text-zinc-400"
          >
            Clear all
          </button>
        </ChipRow>
      ) : null}
    </div>
  );
}
