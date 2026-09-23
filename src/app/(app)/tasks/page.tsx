import Link from "next/link";
import { Suspense } from "react";

import { requirePermission } from "@/lib/rbac/session";
import { listTasks } from "@/lib/tasks/service";
import { listTasksQuery } from "@/lib/tasks/schemas";
import { TASK_STATUSES, TASK_PRIORITIES } from "@/lib/tasks/constants";
import {
  TaskPriorityBadge,
  TaskStatusBadge,
  formatDate,
} from "@/components/work/badges";
import { WorkEmptyState } from "@/components/work/empty";
import { WorkTableSkeleton } from "@/components/work/skeleton";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

type Search = { [key: string]: string | string[] | undefined };

function first(v: string | string[] | undefined): string | undefined {
  return Array.isArray(v) ? v[0] : v;
}

const statusLabels: Record<string, string> = {
  todo: "To do",
  in_progress: "In progress",
  blocked: "Blocked",
  completed: "Completed",
  cancelled: "Cancelled",
};

const priorityLabels: Record<string, string> = {
  low: "Low",
  medium: "Medium",
  high: "High",
  urgent: "Urgent",
};

async function TaskList({
  searchParams,
  scope,
}: {
  searchParams: Search;
  scope: import("@/lib/rbac/scope").ScopeActor;
}) {
  const parsed = listTasksQuery.safeParse({
    page: first(searchParams.page) ?? "1",
    pageSize: first(searchParams.pageSize) ?? "20",
    q: first(searchParams.q) ?? undefined,
    status: first(searchParams.status) ?? undefined,
    priority: first(searchParams.priority) ?? undefined,
    sort: first(searchParams.sort) ?? "createdAt",
    dir: first(searchParams.dir) ?? "desc",
  });

  const query = parsed.success ? parsed.data : listTasksQuery.parse({});
  const result = await listTasks(query, scope);

  const hasQuery = Boolean(query.q || query.status || query.priority);

  if (result.items.length === 0 && !hasQuery) {
    return (
      <WorkEmptyState
        title="No tasks yet"
        description="Create your first task to start tracking internal work."
        actionHref="/tasks/new"
        actionLabel="New task"
      />
    );
  }
  if (result.items.length === 0) {
    return <WorkEmptyState hasQuery title="" description="" />;
  }

  const buildQuery = (patch: Record<string, string>) => {
    const params = new URLSearchParams();
    params.set("page", String(patch.page ?? query.page));
    if (query.q) params.set("q", query.q);
    if (query.status) params.set("status", query.status);
    if (query.priority) params.set("priority", query.priority);
    if (patch.q) params.set("q", patch.q);
    if (patch.status) params.set("status", patch.status);
    if (patch.priority) params.set("priority", patch.priority);
    return `?${params.toString()}`;
  };

  return (
    <div className="space-y-4">
      <form method="get" className="flex flex-wrap gap-2">
        <input
          name="q"
          defaultValue={query.q ?? ""}
          placeholder="Search tasks…"
          className="h-9 w-56 rounded-md border border-zinc-200 bg-white px-3 text-sm focus:border-zinc-400 focus:outline-none dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
        />
        <select
          name="status"
          defaultValue={query.status ?? ""}
          className="h-9 rounded-md border border-zinc-200 bg-white px-2 text-sm dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
        >
          <option value="">All statuses</option>
          {TASK_STATUSES.map((s) => (
            <option key={s} value={s}>
              {statusLabels[s]}
            </option>
          ))}
        </select>
        <select
          name="priority"
          defaultValue={query.priority ?? ""}
          className="h-9 rounded-md border border-zinc-200 bg-white px-2 text-sm dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
        >
          <option value="">All priorities</option>
          {TASK_PRIORITIES.map((p) => (
            <option key={p} value={p}>
              {priorityLabels[p]}
            </option>
          ))}
        </select>
        <button
          type="submit"
          className="h-9 rounded-md bg-zinc-900 px-3 text-sm font-medium text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200"
        >
          Filter
        </button>
      </form>

      <div className="overflow-x-auto rounded-lg border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-zinc-200 bg-zinc-50 text-xs uppercase tracking-wide text-zinc-500 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-400">
            <tr>
              <th className="px-4 py-3 font-medium">Title</th>
              <th className="px-4 py-3 font-medium">Status</th>
              <th className="px-4 py-3 font-medium">Priority</th>
              <th className="px-4 py-3 font-medium">Assignee</th>
              <th className="px-4 py-3 font-medium">Due</th>
              <th className="px-4 py-3 font-medium">Related</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
            {result.items.map((task) => (
              <tr key={task.id} className="hover:bg-zinc-50 dark:hover:bg-zinc-800/60">
                <td className="px-4 py-3">
                  <Link href={`/tasks/${task.id}`} className="font-medium text-zinc-900 hover:underline dark:text-zinc-100">
                    {task.title}
                  </Link>
                </td>
                <td className="px-4 py-3">
                  <TaskStatusBadge status={task.status} />
                </td>
                <td className="px-4 py-3">
                  <TaskPriorityBadge priority={task.priority} />
                </td>
                <td className="px-4 py-3 text-zinc-600 dark:text-zinc-300">{task.assignedTo?.name ?? "—"}</td>
                <td className="px-4 py-3 text-zinc-600 dark:text-zinc-300">{formatDate(task.dueDate)}</td>
                <td className="px-4 py-3 text-zinc-600 dark:text-zinc-300">
                  {task.ticket?.ticketNumber ?? task.order?.orderNumber ?? task.quote?.quoteNumber ?? task.customer?.name ?? task.lead?.title ?? "—"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="flex items-center justify-between text-sm text-zinc-500 dark:text-zinc-400">
        <span>
          {result.total} task{result.total === 1 ? "" : "s"} · page {result.page} of {result.pageCount}
        </span>
        <div className="flex gap-2">
          {query.page > 1 ? (
            <Link className={cn(buttonVariants({ variant: "outline", size: "sm" }))} href={buildQuery({ page: String(query.page - 1) })}>
              Previous
            </Link>
          ) : null}
          {query.page < result.pageCount ? (
            <Link className={cn(buttonVariants({ variant: "outline", size: "sm" }))} href={buildQuery({ page: String(query.page + 1) })}>
              Next
            </Link>
          ) : null}
        </div>
      </div>
    </div>
  );
}

export default async function TasksPage({ searchParams }: { searchParams: Promise<Search> }) {
  const user = await requirePermission("tasks.view");
  const sp = await searchParams;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold tracking-tight">Tasks</h2>
          <p className="text-sm text-zinc-500 dark:text-zinc-400">Internal work items linked to leads, quotes, orders and tickets</p>
        </div>
        <Link href="/tasks/new" className={cn(buttonVariants({ size: "sm" }))}>
          New task
        </Link>
      </div>

      <Suspense fallback={<WorkTableSkeleton />}>
        <TaskList searchParams={sp} scope={user} />
      </Suspense>
    </div>
  );
}
