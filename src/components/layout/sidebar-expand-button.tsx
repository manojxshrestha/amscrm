"use client";

import { PanelLeftOpen } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useSidebarCollapsed } from "@/hooks/use-sidebar-collapsed";

export function SidebarExpandButton() {
  const { collapsed, toggle } = useSidebarCollapsed();

  if (!collapsed) return null;

  return (
    <Button
      variant="ghost"
      size="icon"
      onClick={toggle}
      aria-label="Show sidebar"
      data-testid="sidebar-expand"
      title="Show sidebar"
    >
      <PanelLeftOpen className="h-4 w-4" />
    </Button>
  );
}
