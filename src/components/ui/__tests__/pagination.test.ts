import { describe, expect, it } from "vitest";
import { getPaginationItems } from "../pagination";
import { applyTableState } from "@/hooks/use-table";

describe("getPaginationItems", () => {
  it("returns empty for single page", () => {
    expect(getPaginationItems(1, 1)).toEqual([]);
  });

  it("shows prev/next and window around current", () => {
    const items = getPaginationItems(5, 10);
    const types = items.map((i) => i.type);
    expect(types[0]).toBe("prev");
    expect(types[types.length - 1]).toBe("next");
    expect(items).toContainEqual({ type: "page", page: 5 });
    expect(items).toContainEqual({ type: "page", page: 1 });
    expect(items).toContainEqual({ type: "page", page: 10 });
  });

  it("adds ellipsis for large gaps", () => {
    const items = getPaginationItems(10, 20);
    expect(items.some((i) => i.type === "ellipsis")).toBe(true);
  });

  it("clamps prev/next at edges", () => {
    const first = getPaginationItems(1, 5);
    expect(first[0]).toEqual({ type: "prev", page: 1 });
    const last = getPaginationItems(5, 5);
    expect(last[last.length - 1]).toEqual({ type: "next", page: 5 });
  });
});

describe("applyTableState", () => {
  const data = [
    { id: "1", name: "Alpha", total: 30 },
    { id: "2", name: "Beta", total: 10 },
    { id: "3", name: "Gamma", total: 20 },
  ];

  it("sorts ascending", () => {
    const { rows } = applyTableState(data, {
      sorting: { id: "total", desc: false },
      itemsPerPage: 10,
    });
    expect(rows.map((r) => r.total)).toEqual([10, 20, 30]);
  });

  it("filters by exact value", () => {
    const { rows, total } = applyTableState(data, {
      filters: { name: "Beta" },
    });
    expect(total).toBe(1);
    expect(rows[0].id).toBe("2");
  });

  it("searches across keys", () => {
    const { total } = applyTableState(data, {
      searchQuery: "gam",
      searchKeys: ["name"],
    });
    expect(total).toBe(1);
  });

  it("paginates", () => {
    const { rows, pageCount, total } = applyTableState(data, {
      currentPage: 1,
      itemsPerPage: 2,
    });
    expect(total).toBe(3);
    expect(pageCount).toBe(2);
    expect(rows).toHaveLength(1);
  });
});
