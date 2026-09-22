import { getSessionUser } from "@/lib/rbac/session";
import { LogoutButton } from "@/components/layout/logout-button";
import { NotificationBell } from "@/components/notifications/notification-bell";
import { Badge } from "@/components/ui/badge";

export async function Header({ title }: { title: string }) {
  const user = await getSessionUser();

  return (
    <header className="flex h-14 items-center justify-between border-b border-zinc-200 bg-white px-6">
      <h1 className="text-sm font-semibold text-zinc-900">{title}</h1>
      <div className="flex items-center gap-3">
        {user ? (
          <>
            <NotificationBell userId={user.id} />
            <div className="hidden text-right sm:block">
              <p className="text-sm font-medium text-zinc-900">{user.name ?? user.email}</p>
              <p className="text-xs text-zinc-500">{user.email}</p>
            </div>
            {user.roles[0] ? (
              <Badge variant="secondary" className="hidden sm:inline-flex">
                {user.roles[0]}
              </Badge>
            ) : null}
            <LogoutButton />
          </>
        ) : (
          <Badge variant="outline" className="text-zinc-500">
            Signed out
          </Badge>
        )}
      </div>
    </header>
  );
}
