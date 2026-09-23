"use client";

import { useCallback, useEffect, useState } from "react";

const SHELL_ID = "app-shell";

function getShell(): HTMLElement | null {
  return document.getElementById(SHELL_ID);
}

export function useBrowserFullscreen() {
  const [active, setActive] = useState(false);

  useEffect(() => {
    function onChange() {
      setActive(Boolean(document.fullscreenElement));
    }
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);

  const enter = useCallback(async () => {
    const shell = getShell();
    if (!shell || document.fullscreenElement) return;
    try {
      await shell.requestFullscreen();
    } catch {
      /* browser may block fullscreen */
    }
  }, []);

  const exit = useCallback(async () => {
    if (!document.fullscreenElement) return;
    try {
      await document.exitFullscreen();
    } catch {
      /* ignore */
    }
  }, []);

  const toggle = useCallback(async () => {
    if (document.fullscreenElement) {
      await exit();
    } else {
      await enter();
    }
  }, [enter, exit]);

  return { active, enter, exit, toggle };
}
