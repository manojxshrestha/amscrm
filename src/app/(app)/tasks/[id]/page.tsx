import Link from "next/link";
import { notFound } from "next/navigation";

import { requirePermission, toPrincipal } from "@/lib/rbac/session";
import { getTask } from "@/lib/tasks/service";
import { TASK_STATUSES, canTransitionTask, type TaskStatus } from "@/lib/tasks/constants";
import { loadDocumentsPanel } from "@/lib/documents/panel";
import {
  TaskPriorityBadge,
  TaskStatusBadge,
  formatDate,
} from "@/components/work/badges";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { TaskActions } from "@/components/work/task-actions";
import { TaskComments } from "@/components/work/task-comments";
import { DocumentsPanel } from "@/components/documents/documents-panel";

export const dynamic = "force-dynamic";

const statusLabels: Record<string, string> = {
  todo: "To do",
  in_progress: "In progress",
  blocked: "Blocked",
  completed: "Completed",
  cancelled: "Cancelled",
};

export default async function TaskDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requirePermission("tasks.view");
  const { id } = await params;

  let task;
  try {
    task = await getTask(id, user);
  } catch {
    notFound();
  }

  const current = task.status as TaskStatus;
  const nextStatuses = TASK_STATUSES.filter(
    (s) => s !== current && canTransitionTask(current, s),
  );
  const docs = await loadDocumentsPanel(toPrincipal(user), "task", task.id);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-lg font-semibold tracking-tight">{task.title}</h2>
            <TaskStatusBadge status={task.status} />
            <TaskPriorityBadge priority={task.priority} />
          </div>
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            Created {formatDate(task.createdAt)}
            {task.assignedTo ? ` · Assigned to ${task.assignedTo.name ?? task.assignedTo.email}` : ""}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link href={`/tasks/${task.id}/edit`} className={cn(buttonVariants({ variant: "outline", size: "sm" }))}>
            Edit
          </Link>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <section className="rounded-lg border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
            <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">Description</h3>
            <p className="mt-2 whitespace-pre-wrap text-sm text-zinc-700 dark:text-zinc-300">
              {task.description || "No description."}
            </p>
          </section>

          <section className="rounded-lg border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
            <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">Comments</h3>
            <TaskComments
              taskId={task.id}
              initialComments={task.comments.map((c) => ({
                id: c.id,
                body: c.body,
                userName: c.user?.name ?? c.user?.email ?? "Unknown",
                createdAt: c.createdAt.toISOString(),
              }))}
            />
          </section>

          <DocumentsPanel
            entityType="task"
            entityId={task.id}
            documents={docs.documents}
            canUpload={docs.canUpload}
            canDelete={docs.canDelete}
          />
        </div>

        <div className="space-y-4">
          <section className="rounded-lg border border-zinc-200 bg-white p-4 text-sm dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100">
            <h3 className="mb-3 text-sm font-semibold text-zinc-900 dark:text-zinc-100">Details</h3>
            <dl className="space-y-2">
              <div className="flex justify-between gap-3">
                <dt className="text-zinc-500">Due</dt>
                <dd className="text-zinc-800">{formatDate(task.dueDate)}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-zinc-500">Completed</dt>
                <dd className="text-zinc-800">{formatDate(task.completedAt)}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-zinc-500">Customer</dt>
                <dd className="text-zinc-800">
                  {task.customer ? (
                    <Link href={`/customers/${task.customer.id}`} className="hover:underline">
                      {task.customer.name}
                    </Link>
                  ) : (
                    "—"
                  )}
                </dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-zinc-500">Lead</dt>
                <dd className="text-zinc-800">
                  {task.lead ? (
                    <Link href={`/leads/${task.lead.id}`} className="hover:underline">
                      {task.lead.title}
                    </Link>
                  ) : (
                    "—"
                  )}
                </dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-zinc-500">Quote</dt>
                <dd className="text-zinc-800">
                  {task.quote ? (
                    <Link href={`/quotations/${task.quote.id}`} className="hover:underline">
                      {task.quote.quoteNumber}
                    </Link>
                  ) : (
                    "—"
                  )}
                </dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-zinc-500">Order</dt>
                <dd className="text-zinc-800">
                  {task.order ? (
                    <Link href={`/orders/${task.order.id}`} className="hover:underline">
                      {task.order.orderNumber}
                    </Link>
                  ) : (
                    "—"
                  )}
                </dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-zinc-500">Ticket</dt>
                <dd className="text-zinc-800">
                  {task.ticket ? (
                    <Link href={`/tickets/${task.ticket.id}`} className="hover:underline">
                      {task.ticket.ticketNumber}
                    </Link>
                  ) : (
                    "—"
                  )}
                </dd>
              </div>
            </dl>
          </section>

          <TaskActions taskId={task.id} nextStatuses={nextStatuses.map((s) => ({ value: s, label: statusLabels[s] }))} />
        </div>
      </div>
    </div>
  );
}
