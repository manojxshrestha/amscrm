import { requirePermission } from "@/lib/rbac/session";
import { UsersPanel } from "@/components/admin/users-panel";

export const dynamic = "force-dynamic";

export default async function SettingsUsersPage() {
  const user = await requirePermission("users.manage");

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-semibold tracking-tight text-zinc-900 dark:text-zinc-100">
          Users
        </h2>
        <p className="text-sm text-zinc-500 dark:text-zinc-400">
          Create accounts, assign roles, reset passwords, and deactivate access
        </p>
      </div>
      <UsersPanel canManageRoles={user.permissions.includes("roles.manage")} currentUserId={user.id} />
    </div>
  );
}
