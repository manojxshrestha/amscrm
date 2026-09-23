"use client";

import { PanelLeftClose } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useSidebarCollapsed } from "@/hooks/use-sidebar-collapsed";

export function SidebarCollapseButton() {
  const { toggle } = useSidebarCollapsed();

  return (
    <Button
      variant="ghost"
      size="icon"
      className="h-7 w-7"
      onClick={toggle}
      aria-label="Hide sidebar"
      data-testid="sidebar-collapse"
      title="Hide sidebar"
    >
      <PanelLeftClose className="h-4 w-4" />
    </Button>
  );
}
