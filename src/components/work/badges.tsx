import { cn } from "@/lib/utils";
import {
  TASK_PRIORITIES,
  TASK_STATUSES,
  type TaskPriority,
  type TaskStatus,
} from "@/lib/tasks/constants";
import {
  TICKET_PRIORITIES,
  TICKET_STATUSES,
  type TicketPriority,
  type TicketStatus,
} from "@/lib/tickets/constants";

export const TASK_STATUS_LABELS: Record<TaskStatus, string> = {
  todo: "To do",
  in_progress: "In progress",
  blocked: "Blocked",
  completed: "Completed",
  cancelled: "Cancelled",
};

export const TASK_PRIORITY_LABELS: Record<TaskPriority, string> = {
  low: "Low",
  medium: "Medium",
  high: "High",
  urgent: "Urgent",
};

export const TICKET_STATUS_LABELS: Record<TicketStatus, string> = {
  open: "Open",
  in_progress: "In progress",
  waiting: "Waiting",
  resolved: "Resolved",
  closed: "Closed",
};

export const TICKET_PRIORITY_LABELS: Record<TicketPriority, string> = {
  low: "Low",
  medium: "Medium",
  high: "High",
  urgent: "Urgent",
};

const taskStatusStyles: Record<TaskStatus, string> = {
  todo: "bg-zinc-100 text-zinc-700",
  in_progress: "bg-blue-100 text-blue-700",
  blocked: "bg-amber-100 text-amber-800",
  completed: "bg-emerald-100 text-emerald-700",
  cancelled: "bg-rose-100 text-rose-700",
};

const ticketStatusStyles: Record<TicketStatus, string> = {
  open: "bg-zinc-100 text-zinc-700",
  in_progress: "bg-blue-100 text-blue-700",
  waiting: "bg-amber-100 text-amber-800",
  resolved: "bg-emerald-100 text-emerald-700",
  closed: "bg-zinc-200 text-zinc-600",
};

const priorityStyles: Record<string, string> = {
  low: "bg-zinc-100 text-zinc-600",
  medium: "bg-sky-100 text-sky-700",
  high: "bg-orange-100 text-orange-700",
  urgent: "bg-rose-100 text-rose-700",
};

function badge(className: string, children: React.ReactNode) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium",
        className,
      )}
    >
      {children}
    </span>
  );
}

export function TaskStatusBadge({ status }: { status: string }) {
  const known = (TASK_STATUSES as readonly string[]).includes(status)
    ? (status as TaskStatus)
    : "todo";
  return badge(taskStatusStyles[known], TASK_STATUS_LABELS[known]);
}

export function TaskPriorityBadge({ priority }: { priority: string }) {
  const known = (TASK_PRIORITIES as readonly string[]).includes(priority)
    ? (priority as TaskPriority)
    : "medium";
  return badge(priorityStyles[known], TASK_PRIORITY_LABELS[known]);
}

export function TicketStatusBadge({ status }: { status: string }) {
  const known = (TICKET_STATUSES as readonly string[]).includes(status)
    ? (status as TicketStatus)
    : "open";
  return badge(ticketStatusStyles[known], TICKET_STATUS_LABELS[known]);
}

export function TicketPriorityBadge({ priority }: { priority: string }) {
  const known = (TICKET_PRIORITIES as readonly string[]).includes(priority)
    ? (priority as TicketPriority)
    : "medium";
  return badge(priorityStyles[known], TICKET_PRIORITY_LABELS[known]);
}

export function formatDate(value: Date | string | null | undefined): string {
  if (!value) return "—";
  const d = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
}
