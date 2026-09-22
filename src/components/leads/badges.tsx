import { Badge } from "@/components/ui/badge";
import { statusLabel } from "@/lib/leads/constants";

const STATUS_VARIANT: Record<string, "default" | "secondary" | "outline" | "success" | "warning" | "destructive"> = {
  new: "secondary",
  contacted: "outline",
  qualified: "success",
  requirement_collected: "outline",
  specification: "outline",
  quotation: "warning",
  negotiation: "warning",
  won: "success",
  lost: "destructive",
};

export function LeadStatusBadge({ status }: { status: string }) {
  return (
    <Badge variant={STATUS_VARIANT[status] ?? "secondary"} className="capitalize">
      {statusLabel(status)}
    </Badge>
  );
}

export function PriorityBadge({ priority }: { priority: string }) {
  const variant =
    priority === "urgent"
      ? "destructive"
      : priority === "high"
        ? "warning"
        : priority === "low"
          ? "outline"
          : "secondary";

  return (
    <Badge variant={variant} className="capitalize">
      {priority}
    </Badge>
  );
}

export function formatLeadDate(value: string | Date | null | undefined): string {
  if (!value) return "—";
  const d = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export function formatLeadDateTime(value: string | Date | null | undefined): string {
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

export function leadMatchesSearch(
  lead: { title: string; contactName?: string | null; email?: string | null; company?: string | null; phone?: string | null },
  q: string,
): boolean {
  if (!q.trim()) return true;
  const needle = q.trim().toLowerCase();
  return [lead.title, lead.contactName, lead.email, lead.company, lead.phone]
    .filter(Boolean)
    .some((v) => String(v).toLowerCase().includes(needle));
}
