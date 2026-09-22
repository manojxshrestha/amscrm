import { cn } from "@/lib/utils";
import { ORDER_STATUS_LABELS, isOrderStatus } from "@/lib/orders/constants";

const STATUS_TONES: Record<string, string> = {
  new: "border-zinc-200 bg-zinc-100 text-zinc-700",
  confirmed: "border-blue-200 bg-blue-50 text-blue-700",
  processing: "border-indigo-200 bg-indigo-50 text-indigo-700",
  production: "border-violet-200 bg-violet-50 text-violet-700",
  ready: "border-amber-200 bg-amber-50 text-amber-700",
  delivered: "border-cyan-200 bg-cyan-50 text-cyan-700",
  completed: "border-emerald-200 bg-emerald-50 text-emerald-700",
  cancelled: "border-rose-200 bg-rose-50 text-rose-700",
  on_hold: "border-orange-200 bg-orange-50 text-orange-700",
};

export function OrderStatusBadge({ status }: { status: string }) {
  const label = isOrderStatus(status) ? ORDER_STATUS_LABELS[status] : status;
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

export function formatOrderDate(value: Date | string | null | undefined): string {
  if (!value) return "—";
  const d = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
}

export function formatOrderMoney(amount: unknown, currency = "EUR"): string {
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
