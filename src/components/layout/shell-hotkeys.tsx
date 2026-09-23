"use client";

import { useEffect } from "react";
import { useGlobalHotkeys } from "@/hooks/use-global-hotkeys";
import { useSidebarCollapsed } from "@/hooks/use-sidebar-collapsed";

export function ShellHotkeys() {
  useGlobalHotkeys({ enabled: true });
  const { collapsed, setCollapsed, restoreStored } = useSidebarCollapsed();

  useEffect(() => {
    if (!collapsed && restoreStored()) {
      setCollapsed(true);
    }
  }, [collapsed, setCollapsed, restoreStored]);

  return null;
}
