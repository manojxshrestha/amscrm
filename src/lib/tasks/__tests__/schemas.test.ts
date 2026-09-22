import { describe, expect, it } from "vitest";
import {
  addTaskComment,
  changeTaskStatus,
  createTask,
  listTasksQuery,
  updateTask,
} from "@/lib/tasks/schemas";

describe("task schemas", () => {
  it("createTask applies defaults", () => {
    const parsed = createTask.parse({ title: "Follow up with Acme" });
    expect(parsed.status).toBe("todo");
    expect(parsed.priority).toBe("medium");
    expect(parsed.description).toBeUndefined();
    expect(parsed.dueDate).toBeUndefined();
  });

  it("createTask rejects empty title", () => {
    expect(createTask.safeParse({ title: "" }).success).toBe(false);
    expect(createTask.safeParse({}).success).toBe(false);
  });

  it("createTask coerces empty optional strings to undefined", () => {
    const parsed = createTask.parse({ title: "Task", description: "", assignedToId: "" });
    expect(parsed.description).toBeUndefined();
    expect(parsed.assignedToId).toBeUndefined();
  });

  it("createTask rejects invalid status/priority", () => {
    expect(createTask.safeParse({ title: "T", status: "done" }).success).toBe(false);
    expect(createTask.safeParse({ title: "T", priority: "critical" }).success).toBe(false);
  });

  it("createTask coerces dueDate strings", () => {
    const parsed = createTask.parse({ title: "T", dueDate: "2026-10-01" });
    expect(parsed.dueDate).toBeInstanceOf(Date);
  });

  it("updateTask allows partial fields", () => {
    const parsed = updateTask.parse({ title: "New title" });
    expect(parsed.title).toBe("New title");
    expect(parsed.priority).toBeUndefined();
    expect(updateTask.safeParse({ title: "" }).success).toBe(false);
  });

  it("changeTaskStatus requires a known status", () => {
    expect(changeTaskStatus.parse({ status: "completed" }).status).toBe("completed");
    expect(changeTaskStatus.safeParse({ status: "done" }).success).toBe(false);
    expect(changeTaskStatus.parse({ status: "blocked", note: "" }).note).toBeUndefined();
  });

  it("addTaskComment requires non-empty body", () => {
    expect(addTaskComment.safeParse({ body: "" }).success).toBe(false);
    expect(addTaskComment.parse({ body: "hello" }).body).toBe("hello");
  });

  it("listTasksQuery applies pagination defaults", () => {
    const parsed = listTasksQuery.parse({});
    expect(parsed.page).toBe(1);
    expect(parsed.pageSize).toBe(20);
    expect(parsed.sort).toBe("createdAt");
    expect(parsed.dir).toBe("desc");
  });

  it("listTasksQuery coerces numeric query params", () => {
    const parsed = listTasksQuery.parse({ page: "3", pageSize: "50", status: "todo" });
    expect(parsed.page).toBe(3);
    expect(parsed.pageSize).toBe(50);
    expect(parsed.status).toBe("todo");
  });

  it("listTasksQuery rejects invalid status/sort", () => {
    expect(listTasksQuery.safeParse({ status: "done" }).success).toBe(false);
    expect(listTasksQuery.safeParse({ sort: "title" }).success).toBe(false);
    expect(listTasksQuery.safeParse({ page: "0" }).success).toBe(false);
    expect(listTasksQuery.safeParse({ pageSize: "500" }).success).toBe(false);
  });
});
