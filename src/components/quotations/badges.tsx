import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { QUOTE_STATUS_LABELS, isQuoteStatus } from "@/lib/quotations/constants";

const STATUS_TONES: Record<string, string> = {
  draft: "border-zinc-200 bg-zinc-100 text-zinc-700",
  sent: "border-blue-200 bg-blue-50 text-blue-700",
  viewed: "border-indigo-200 bg-indigo-50 text-indigo-700",
  negotiation: "border-amber-200 bg-amber-50 text-amber-700",
  accepted: "border-emerald-200 bg-emerald-50 text-emerald-700",
  rejected: "border-rose-200 bg-rose-50 text-rose-700",
  expired: "border-zinc-200 bg-zinc-100 text-zinc-500",
  cancelled: "border-zinc-200 bg-zinc-100 text-zinc-500",
};

export function QuoteStatusBadge({ status }: { status: string }) {
  const label = isQuoteStatus(status) ? QUOTE_STATUS_LABELS[status] : status;
  const tone = STATUS_TONES[status] ?? "border-zinc-200 bg-zinc-100 text-zinc-700";
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-medium",
        tone,
      )}
    >
      {label}
    </span>
  );
}

export function QuoteVersionBadge({ version }: { version: number }) {
  if (version <= 1) return null;
  return <Badge variant="outline">v{version}</Badge>;
}

export function formatQuoteDate(value: Date | string | null | undefined): string {
  if (!value) return "—";
  const d = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
}

/** Accepts number, numeric string, or Prisma Decimal (toString). */
export function formatQuoteMoney(
  amount: unknown,
  currency = "EUR",
): string {
  if (amount === null || amount === undefined || amount === "") return "—";
  const n =
    typeof amount === "number"
      ? amount
      : typeof amount === "string"
        ? Number(amount)
        : typeof amount === "object" && "toString" in amount
          ? Number(String(amount))
          : NaN;
  if (Number.isNaN(n)) return "—";
  return new Intl.NumberFormat("en-CY", {
    style: "currency",
    currency,
    minimumFractionDigits: 2,
  }).format(n);
}
