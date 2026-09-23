import { beforeEach, describe, expect, it, vi } from "vitest";

const taskFindMany = vi.fn();
const taskCount = vi.fn();
const taskFindFirst = vi.fn();
const taskUpdate = vi.fn();

vi.mock("@/lib/prisma", () => ({
  prisma: {
    task: {
      findMany: (...a: unknown[]) => taskFindMany(...a),
      count: (...a: unknown[]) => taskCount(...a),
      findFirst: (...a: unknown[]) => taskFindFirst(...a),
      update: (...a: unknown[]) => taskUpdate(...a),
    },
  },
}));

const notifyFn = vi.fn();
vi.mock("@/lib/notifications/service", () => ({
  notify: (...a: unknown[]) => notifyFn(...a),
}));

import { deleteTask, getTask, listTasks, updateTask } from "@/lib/tasks/service";
import { NotFoundError } from "@/lib/errors";
import { listTasksQuery } from "@/lib/tasks/schemas";
import { ROLE_SEEDS } from "../../../../prisma/role-seeds";

function scopeFor(roleName: string, id: string) {
  const role = ROLE_SEEDS.find((r) => r.name === roleName);
  if (!role) throw new Error(`missing role ${roleName}`);
  return { id, permissions: role.permissions, isActive: true };
}

const query = listTasksQuery.parse({});

beforeEach(() => {
  vi.clearAllMocks();
  taskCount.mockResolvedValue(0);
  taskFindMany.mockResolvedValue([]);
  taskFindFirst.mockResolvedValue(null);
});

describe("listTasks scoping", () => {
  it("scopes employee to assigned/created tasks", async () => {
    await listTasks(query, scopeFor("employee", "emp-1"));
    const args = taskFindMany.mock.calls[0]?.[0] as {
      where: { AND: unknown[] };
    };
    expect(args.where.AND[1]).toEqual({
      OR: [{ assignedToId: "emp-1" }, { createdById: "emp-1" }],
    });
  });

  it("does not scope hr_manager", async () => {
    await listTasks(query, scopeFor("hr_manager", "hr-1"));
    const args = taskFindMany.mock.calls[0]?.[0] as { where: object };
    expect(args.where).not.toHaveProperty("AND");
  });
});

describe("getTask / mutation IDOR", () => {
  it("getTask denies out-of-scope task", async () => {
    taskFindFirst.mockResolvedValue(null);
    await expect(getTask("task-1", scopeFor("employee", "emp-1"))).rejects.toThrow(
      NotFoundError,
    );
    const args = taskFindFirst.mock.calls[0]?.[0] as { where: { AND: unknown[] } };
    expect(args.where.AND[0]).toMatchObject({ id: "task-1" });
  });

  it("updateTask does not write when out of scope", async () => {
    taskFindFirst.mockResolvedValue(null);
    await expect(
      updateTask("task-1", { title: "Hijack" }, scopeFor("employee", "emp-1")),
    ).rejects.toThrow(NotFoundError);
    expect(taskUpdate).not.toHaveBeenCalled();
  });

  it("deleteTask does not write when out of scope", async () => {
    taskFindFirst.mockResolvedValue(null);
    await expect(deleteTask("task-1", scopeFor("employee", "emp-1"))).rejects.toThrow(
      NotFoundError,
    );
    expect(taskUpdate).not.toHaveBeenCalled();
  });

  it("hr_manager can update any task", async () => {
    taskFindFirst.mockResolvedValue({ id: "task-1" });
    taskUpdate.mockResolvedValue({ id: "task-1", title: "Updated" });
    const result = await updateTask(
      "task-1",
      { title: "Updated" },
      scopeFor("hr_manager", "hr-1"),
    );
    expect(taskUpdate).toHaveBeenCalled();
    expect(result.id).toBe("task-1");
  });
});
