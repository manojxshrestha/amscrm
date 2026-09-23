"use client";

import { useEffect } from "react";
import { Maximize2, Minimize2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useBrowserFullscreen } from "@/hooks/use-browser-fullscreen";

export function BrowserFullscreenToggle() {
  const { active, toggle } = useBrowserFullscreen();

  useEffect(() => {
    function onToggle() {
      void toggle();
    }
    document.addEventListener("global-toggle-fullscreen", onToggle);
    return () => document.removeEventListener("global-toggle-fullscreen", onToggle);
  }, [toggle]);

  return (
    <Button
      variant="ghost"
      size="icon"
      onClick={() => void toggle()}
      aria-label={active ? "Exit full screen" : "Enter full screen"}
      aria-pressed={active}
      data-testid="browser-fullscreen-toggle"
      title={active ? "Exit full screen (Esc)" : "Full screen (f)"}
    >
      {active ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
    </Button>
  );
}
