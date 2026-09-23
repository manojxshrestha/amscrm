import Link from "next/link";
import { ChevronLeft, ChevronRight, MoreHorizontal } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type PageItem =
  | { type: "page"; page: number }
  | { type: "ellipsis"; id: string }
  | { type: "prev"; page: number }
  | { type: "next"; page: number };

export function getPaginationItems(current: number, total: number): PageItem[] {
  if (total <= 1) return [];

  const items: PageItem[] = [{ type: "prev", page: Math.max(1, current - 1) }];

  const pages = new Set<number>([1, total, current, current - 1, current + 1]);
  const sorted = [...pages].filter((p) => p >= 1 && p <= total).sort((a, b) => a - b);

  let last = 0;
  for (const page of sorted) {
    if (page - last === 2) {
      items.push({ type: "page", page: last + 1 });
    } else if (page - last > 2) {
      items.push({ type: "ellipsis", id: `e-${page}` });
    }
    items.push({ type: "page", page });
    last = page;
  }

  items.push({ type: "next", page: Math.min(total, current + 1) });
  return items;
}

export function Pagination({
  page,
  pageCount,
  hrefFor,
  className,
}: {
  page: number;
  pageCount: number;
  hrefFor: (page: number) => string;
  className?: string;
}) {
  if (pageCount <= 1) return null;
  const items = getPaginationItems(page, pageCount);

  return (
    <nav
      aria-label="Pagination"
      className={cn("flex flex-wrap items-center justify-end gap-1", className)}
    >
      {items.map((item) => {
        if (item.type === "ellipsis") {
          return (
            <span
              key={item.id}
              className="flex h-8 w-8 items-center justify-center text-zinc-400"
              aria-hidden
            >
              <MoreHorizontal className="h-4 w-4" />
            </span>
          );
        }

        const isCurrent =
          item.type === "page" && item.page === page;
        const disabled =
          (item.type === "prev" && page <= 1) ||
          (item.type === "next" && page >= pageCount);

        const label =
          item.type === "prev" ? "Previous" : item.type === "next" ? "Next" : String(item.page);

        if (disabled) {
          return (
            <span
              key={item.type}
              className={cn(
                buttonVariants({ variant: "outline", size: "sm" }),
                "pointer-events-none opacity-40",
              )}
              aria-disabled
            >
              {item.type === "prev" ? <ChevronLeft className="h-4 w-4" /> : null}
              {item.type === "next" ? <ChevronRight className="h-4 w-4" /> : null}
            </span>
          );
        }

        return (
          <Link
            key={item.type === "page" ? `p-${item.page}` : item.type}
            href={hrefFor(item.page)}
            aria-label={
              item.type === "page" ? `Page ${item.page}` : label
            }
            aria-current={isCurrent ? "page" : undefined}
            className={cn(
              buttonVariants({ variant: isCurrent ? "default" : "outline", size: "sm" }),
              "min-w-8 px-2",
            )}
          >
            {item.type === "prev" ? <ChevronLeft className="h-4 w-4" /> : null}
            {item.type === "next" ? <ChevronRight className="h-4 w-4" /> : null}
            {item.type === "page" ? label : null}
          </Link>
        );
      })}
    </nav>
  );
}
