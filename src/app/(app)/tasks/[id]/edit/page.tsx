import { notFound } from "next/navigation";

import { requirePermission } from "@/lib/rbac/session";
import { prisma } from "@/lib/prisma";
import { getTask } from "@/lib/tasks/service";
import { TaskForm } from "@/components/work/task-form";

export const dynamic = "force-dynamic";

export default async function EditTaskPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requirePermission("tasks.update");
  const { id } = await params;

  let task;
  try {
    task = await getTask(id, user);
  } catch {
    notFound();
  }

  const [users, customers] = await Promise.all([
    prisma.user.findMany({
      where: { isActive: true },
      select: { id: true, name: true, email: true },
      orderBy: { name: "asc" },
    }),
    prisma.customer.findMany({
      where: { deletedAt: null },
      select: { id: true, name: true },
      orderBy: { name: "asc" },
      take: 500,
    }),
  ]);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-semibold tracking-tight">Edit task</h2>
        <p className="text-sm text-zinc-500 dark:text-zinc-400">{task.title}</p>
      </div>
      <TaskForm
        mode="edit"
        taskId={task.id}
        users={users.map((u) => ({ id: u.id, label: u.name ?? u.email }))}
        customers={customers.map((c) => ({ id: c.id, label: c.name }))}
        initial={{
          title: task.title,
          description: task.description ?? undefined,
          status: task.status,
          priority: task.priority,
          dueDate: task.dueDate ? task.dueDate.toISOString().slice(0, 10) : undefined,
          assignedToId: task.assignedTo?.id ?? undefined,
          customerId: task.customer?.id ?? undefined,
        }}
      />
    </div>
  );
}
