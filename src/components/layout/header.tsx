import { getSessionUser } from "@/lib/rbac/session";
import { BrowserFullscreenToggle } from "@/components/layout/browser-fullscreen-toggle";
import { LogoutButton } from "@/components/layout/logout-button";
import { GlobalSearch } from "@/components/layout/global-search";
import { NotificationBell } from "@/components/notifications/notification-bell";
import { SidebarExpandButton } from "@/components/layout/sidebar-expand-button";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { Badge } from "@/components/ui/badge";

export async function Header() {
  const user = await getSessionUser();

  return (
    <header className="app-header grid h-14 grid-cols-[1fr_auto_1fr] items-center gap-4 border-b border-zinc-200 bg-white px-6 dark:border-zinc-800 dark:bg-zinc-900">
      <div className="flex min-w-0 items-center gap-2">
        <SidebarExpandButton />
      </div>
      <div className="flex items-center justify-center gap-2">
        <ThemeToggle />
        <BrowserFullscreenToggle />
        <GlobalSearch />
      </div>
      <div className="flex min-w-0 items-center justify-end gap-3">
        {user ? (
          <>
            <NotificationBell userId={user.id} />
            <div className="hidden text-right sm:block">
              <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100">{user.name ?? user.email}</p>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">{user.email}</p>
            </div>
            {user.roles[0] ? (
              <Badge variant="secondary" className="hidden sm:inline-flex">
                {user.roles[0]}
              </Badge>
            ) : null}
            <LogoutButton />
          </>
        ) : (
          <Badge variant="outline" className="text-zinc-500 dark:text-zinc-400">
            Signed out
          </Badge>
        )}
      </div>
    </header>
  );
}
