import { requirePermission } from "@/lib/rbac/session";
import { listDepartments } from "@/lib/staff/service";
import { StaffForm } from "@/components/staff/staff-form";

export const dynamic = "force-dynamic";

export default async function NewStaffPage() {
  await requirePermission("staff.create");
  const departments = await listDepartments();

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-semibold tracking-tight">Add staff member</h2>
        <p className="text-sm text-zinc-500 dark:text-zinc-400">
          Link an existing system user to a staff profile
        </p>
      </div>
      <StaffForm departments={departments.map((d) => ({ id: d.id, name: d.name }))} />
    </div>
  );
}
