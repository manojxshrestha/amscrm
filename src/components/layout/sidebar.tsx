"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Users,
  Building2,
  Package,
  FileText,
  ShoppingCart,
  ClipboardList,
  LifeBuoy,
  UserCog,
  CalendarCheck,
  CalendarOff,
  BarChart3,
  Settings,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import type { NavItem } from "@/lib/nav";

const ICONS: Record<string, LucideIcon> = {
  "/dashboard": LayoutDashboard,
  "/leads": Users,
  "/customers": Building2,
  "/products": Package,
  "/quotations": FileText,
  "/orders": ShoppingCart,
  "/tasks": ClipboardList,
  "/tickets": LifeBuoy,
  "/staff": UserCog,
  "/attendance": CalendarCheck,
  "/leave": CalendarOff,
  "/reports": BarChart3,
  "/settings": Settings,
};

const SECTION_LABELS: Record<NavItem["section"], string | null> = {
  main: null,
  operations: "Operations",
  admin: "Administration",
};

export function Sidebar({ items }: { items: NavItem[] }) {
  const pathname = usePathname();

  const isFirstInSection = (index: number): boolean => {
    if (index === 0) return true;
    return items[index - 1].section !== items[index].section;
  };

  return (
    <aside className="flex h-full w-56 shrink-0 flex-col border-r border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
      <div className="flex h-14 items-center border-b border-zinc-200 px-4 dark:border-zinc-800">
        <Link href="/dashboard" className="flex items-center gap-2 font-semibold tracking-tight">
          <span className="flex h-7 w-7 items-center justify-center rounded bg-zinc-900 text-xs font-bold text-white dark:bg-zinc-100 dark:text-zinc-900">
            A
          </span>
          <span className="text-sm">AMS Box CRM</span>
        </Link>
      </div>

      <nav className="flex-1 space-y-4 overflow-y-auto p-3" aria-label="Main navigation">
        {items.length === 0 ? (
          <p className="px-3 text-sm text-zinc-400">No accessible sections.</p>
        ) : null}

        {items.map((item, index) => {
          const showHeader = Boolean(SECTION_LABELS[item.section]) && isFirstInSection(index);
          const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
          const Icon = ICONS[item.href] ?? LayoutDashboard;

          const link = (
            <>
              <Icon className="h-4 w-4" aria-hidden="true" />
              {item.label}
            </>
          );

          return (
            <div key={item.href}>
              {showHeader ? (
                <p className="mb-1 mt-2 px-3 text-xs font-medium uppercase tracking-wide text-zinc-400">
                  {SECTION_LABELS[item.section]}
                </p>
              ) : null}

              {!item.available ? (
                <span
                  className="flex items-center gap-2 rounded-md px-3 py-2 text-sm text-zinc-400"
                  aria-disabled="true"
                  title="Coming in a later phase"
                >
                  {link}
                </span>
              ) : (
                <Link
                  href={item.href}
                  className={cn(
                    "flex items-center gap-2 rounded-md px-3 py-2 text-sm font-medium transition-colors",
                    active
                      ? "bg-zinc-100 text-zinc-900 dark:bg-zinc-800 dark:text-zinc-100"
                      : "text-zinc-600 hover:bg-zinc-50 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100",
                  )}
                  aria-current={active ? "page" : undefined}
                >
                  {link}
                </Link>
              )}
            </div>
          );
        })}
      </nav>
    </aside>
  );
}
