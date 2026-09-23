"use client";

import { useCallback, useSyncExternalStore } from "react";
import {
  SIDEBAR_COLLAPSED_ATTR,
  applySidebarCollapsed,
  isSidebarCollapsed,
  readStoredSidebarCollapsed,
} from "@/lib/sidebar";

function subscribe(callback: () => void) {
  const observer = new MutationObserver(callback);
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: [SIDEBAR_COLLAPSED_ATTR],
  });
  return () => observer.disconnect();
}

function getSnapshot(): boolean {
  return isSidebarCollapsed(document.documentElement);
}

function getServerSnapshot(): boolean {
  return false;
}

export function useSidebarCollapsed() {
  const collapsed = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  const setCollapsed = useCallback((next: boolean) => {
    applySidebarCollapsed(document.documentElement, next);
  }, []);

  const toggle = useCallback(() => {
    applySidebarCollapsed(document.documentElement, !isSidebarCollapsed(document.documentElement));
  }, []);

  return { collapsed, setCollapsed, toggle, restoreStored: readStoredSidebarCollapsed };
}
