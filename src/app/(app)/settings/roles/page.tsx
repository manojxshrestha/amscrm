import { requirePermission } from "@/lib/rbac/session";
import { RolesPanel } from "@/components/admin/roles-panel";

export const dynamic = "force-dynamic";

export default async function SettingsRolesPage() {
  await requirePermission("roles.manage");

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-semibold tracking-tight text-zinc-900 dark:text-zinc-100">
          Roles &amp; permissions
        </h2>
        <p className="text-sm text-zinc-500 dark:text-zinc-400">
          Define permission bundles. System roles cannot be deleted.
        </p>
      </div>
      <RolesPanel />
    </div>
  );
}
