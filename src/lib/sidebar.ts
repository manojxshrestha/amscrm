export const SIDEBAR_COLLAPSED_ATTR = "data-sidebar-collapsed";
export const SIDEBAR_COLLAPSED_STORAGE_KEY = "sidebar-collapsed";

export function isSidebarCollapsed(root: Element | null): boolean {
  return root?.getAttribute(SIDEBAR_COLLAPSED_ATTR) === "true";
}

export function applySidebarCollapsed(root: HTMLElement, collapsed: boolean): void {
  root.setAttribute(SIDEBAR_COLLAPSED_ATTR, collapsed ? "true" : "false");
  try {
    localStorage.setItem(SIDEBAR_COLLAPSED_STORAGE_KEY, collapsed ? "true" : "false");
  } catch {
    /* ignore storage errors */
  }
}

export function readStoredSidebarCollapsed(): boolean {
  try {
    return localStorage.getItem(SIDEBAR_COLLAPSED_STORAGE_KEY) === "true";
  } catch {
    return false;
  }
}
