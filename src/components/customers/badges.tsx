import { Badge } from "@/components/ui/badge";
import { statusLabel } from "@/lib/customers/constants";

const STATUS_VARIANT: Record<
  string,
  "default" | "secondary" | "outline" | "success" | "warning" | "destructive"
> = {
  prospect: "warning",
  active: "success",
  inactive: "outline",
};

export function CustomerStatusBadge({ status }: { status: string }) {
  return (
    <Badge variant={STATUS_VARIANT[status] ?? "secondary"} className="capitalize">
      {statusLabel(status)}
    </Badge>
  );
}

export function CustomerTypeBadge({ type }: { type: string }) {
  return (
    <Badge variant="outline" className="capitalize">
      {type === "company" ? "Company" : "Individual"}
    </Badge>
  );
}

export function formatCustomerDate(value: string | Date | null | undefined): string {
  if (!value) return "—";
  const d = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export function formatCustomerDateTime(value: string | Date | null | undefined): string {
  if (!value) return "—";
  const d = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function customerMatchesSearch(
  customer: {
    name: string;
    email?: string | null;
    phone?: string | null;
    industry?: string | null;
  },
  q: string,
): boolean {
  if (!q.trim()) return true;
  const needle = q.trim().toLowerCase();
  return [customer.name, customer.email, customer.phone, customer.industry]
    .filter(Boolean)
    .some((v) => String(v).toLowerCase().includes(needle));
}
