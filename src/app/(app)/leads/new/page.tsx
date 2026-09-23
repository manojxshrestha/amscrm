import { requirePermission } from "@/lib/rbac/session";
import { LeadForm } from "@/components/leads/lead-form";

export const dynamic = "force-dynamic";

export default async function NewLeadPage() {
  await requirePermission("leads.create");

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <h2 className="text-lg font-semibold tracking-tight">New lead</h2>
        <p className="text-sm text-zinc-500 dark:text-zinc-400">Log an enquiry or manually created lead.</p>
      </div>
      <LeadForm />
    </div>
  );
}
