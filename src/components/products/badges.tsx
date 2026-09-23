import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import {
  PRODUCT_AVAILABILITY,
  PRODUCT_FILE_KINDS,
  PRODUCT_TYPES,
} from "@/lib/products/constants";

export function ProductTypeBadge({ type }: { type: string }) {
  const isCustom = type === "custom";
  return (
    <Badge variant={isCustom ? "default" : "secondary"}>
      {PRODUCT_TYPES.find((t) => t.value === type)?.label ?? type}
    </Badge>
  );
}

export function AvailabilityBadge({ value }: { value: string }) {
  const tone =
    value === "in_stock"
      ? "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950 dark:text-emerald-300 dark:border-emerald-900"
      : value === "discontinued"
        ? "bg-zinc-100 text-zinc-500 border-zinc-200 dark:bg-zinc-800 dark:text-zinc-400 dark:border-zinc-700"
        : "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950 dark:text-amber-300 dark:border-amber-900";

  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-medium",
        tone,
      )}
    >
      {PRODUCT_AVAILABILITY.find((a) => a.value === value)?.label ?? value}
    </span>
  );
}

export function ActiveBadge({ isActive, archived }: { isActive: boolean; archived?: boolean }) {
  if (archived) {
    return (
      <span className="inline-flex items-center rounded-full border border-zinc-200 bg-zinc-100 px-2 py-0.5 text-xs font-medium text-zinc-600 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
        Archived
      </span>
    );
  }
  if (!isActive) {
    return (
      <span className="inline-flex items-center rounded-full border border-rose-200 bg-rose-50 px-2 py-0.5 text-xs font-medium text-rose-700 dark:border-rose-900 dark:bg-rose-950 dark:text-rose-300">
        Inactive
      </span>
    );
  }
  return (
    <span className="inline-flex items-center rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950 dark:text-emerald-300">
      Active
    </span>
  );
}

export function FileKindBadge({ kind }: { kind: string }) {
  return (
    <Badge variant="outline">
      {PRODUCT_FILE_KINDS.find((k) => k.value === kind)?.label ?? kind}
    </Badge>
  );
}

export function formatProductDate(value: Date | string | null | undefined): string {
  if (!value) return "—";
  const d = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
}

export function formatPrice(amount: number | string | null | undefined, currency = "EUR"): string {
  if (amount === null || amount === undefined || amount === "") return "—";
  const n = typeof amount === "string" ? Number(amount) : amount;
  if (Number.isNaN(n)) return "—";
  return new Intl.NumberFormat("en-CY", {
    style: "currency",
    currency,
    minimumFractionDigits: 2,
  }).format(n);
}

export function formatDimensions(
  lengthMm: number | null | undefined,
  widthMm: number | null | undefined,
  heightMm: number | null | undefined,
): string {
  const parts = [lengthMm, widthMm, heightMm].filter(
    (v): v is number => v !== null && v !== undefined,
  );
  if (parts.length === 0) return "—";
  return parts.map((v) => `${v}`).join(" × ") + (parts.length >= 2 ? " mm" : " mm");
}
