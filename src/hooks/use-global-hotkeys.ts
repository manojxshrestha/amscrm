"use client";

import { useEffect } from "react";

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement) {
    return true;
  }
  if (target.isContentEditable) return true;
  if (target instanceof HTMLSelectElement) return true;
  return false;
}

function toggleTheme() {
  const isDark = document.documentElement.classList.toggle("dark");
  try {
    localStorage.setItem("theme", isDark ? "dark" : "light");
  } catch {
    /* ignore storage errors */
  }
}

/**
 * Global shortcuts for the CRM shell:
 * - Ctrl/Cmd+K → open full-screen search
 * - Ctrl/Cmd+/ → toggle light/dark theme
 * - f → toggle browser full screen (YouTube-style; not while typing)
 * Disabled inside text inputs (except Ctrl/Cmd+K).
 */
export function useGlobalHotkeys({ enabled = true }: { enabled?: boolean } = {}) {
  useEffect(() => {
    if (!enabled) return;

    function handleKeyDown(e: KeyboardEvent) {
      const isCtrl = e.ctrlKey || e.metaKey;

      if (!isCtrl && !e.altKey && !e.metaKey && (e.key === "f" || e.key === "F")) {
        if (isEditableTarget(e.target)) return;
        e.preventDefault();
        document.dispatchEvent(new CustomEvent("global-toggle-fullscreen"));
        return;
      }

      if (!isCtrl) return;

      switch (e.key) {
        case "k": {
          e.preventDefault();
          document.dispatchEvent(new CustomEvent("global-focus-search"));
          break;
        }
        case "/": {
          if (isEditableTarget(e.target)) return;
          e.preventDefault();
          toggleTheme();
          break;
        }
        default:
          break;
      }
    }

    document.addEventListener("keydown", handleKeyDown, { capture: true });
    return () => document.removeEventListener("keydown", handleKeyDown, { capture: true });
  }, [enabled]);
}
