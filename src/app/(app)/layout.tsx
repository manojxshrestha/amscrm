import { Header } from "@/components/layout/header";
import { ShellHotkeys } from "@/components/layout/shell-hotkeys";
import { Sidebar } from "@/components/layout/sidebar";
import { ToastProvider } from "@/components/ui/toast";
import { getSessionUser } from "@/lib/rbac/session";
import { filterNavForPermissions, NAV_ITEMS } from "@/lib/nav";
import { redirect } from "next/navigation";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await getSessionUser();
  if (!user) {
    redirect("/login?callbackUrl=/dashboard");
  }

  const navItems = filterNavForPermissions(NAV_ITEMS, user.permissions, user.isActive);

  return (
    <ToastProvider>
      <ShellHotkeys />
      <div id="app-shell" className="flex h-screen overflow-hidden bg-background">
        <div className="app-sidebar hidden md:flex">
          <Sidebar items={navItems} />
        </div>
        <div className="flex min-w-0 flex-1 flex-col">
          <Header />
          <main className="flex-1 overflow-y-auto p-6">{children}</main>
        </div>
      </div>
    </ToastProvider>
  );
}
