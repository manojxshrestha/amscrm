// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  SIDEBAR_COLLAPSED_ATTR,
  SIDEBAR_COLLAPSED_STORAGE_KEY,
  applySidebarCollapsed,
  isSidebarCollapsed,
  readStoredSidebarCollapsed,
} from "@/lib/sidebar";

describe("sidebar collapsed helpers", () => {
  beforeEach(() => {
    document.documentElement.removeAttribute(SIDEBAR_COLLAPSED_ATTR);
    localStorage.removeItem(SIDEBAR_COLLAPSED_STORAGE_KEY);
  });

  afterEach(() => {
    document.documentElement.removeAttribute(SIDEBAR_COLLAPSED_ATTR);
    localStorage.removeItem(SIDEBAR_COLLAPSED_STORAGE_KEY);
  });

  it("reads false when attribute is missing", () => {
    expect(isSidebarCollapsed(document.documentElement)).toBe(false);
    expect(isSidebarCollapsed(null)).toBe(false);
  });

  it("applies and reads collapsed state", () => {
    applySidebarCollapsed(document.documentElement, true);
    expect(isSidebarCollapsed(document.documentElement)).toBe(true);
    expect(readStoredSidebarCollapsed()).toBe(true);

    applySidebarCollapsed(document.documentElement, false);
    expect(isSidebarCollapsed(document.documentElement)).toBe(false);
    expect(readStoredSidebarCollapsed()).toBe(false);
  });

  it("persists to localStorage", () => {
    applySidebarCollapsed(document.documentElement, true);
    expect(localStorage.getItem(SIDEBAR_COLLAPSED_STORAGE_KEY)).toBe("true");
  });
});
