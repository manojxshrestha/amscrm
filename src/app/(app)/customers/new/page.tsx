import { requirePermission } from "@/lib/rbac/session";
import { CustomerForm } from "@/components/customers/customer-form";

export const dynamic = "force-dynamic";

export default async function NewCustomerPage() {
  await requirePermission("customers.create");

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <h2 className="text-lg font-semibold tracking-tight">New customer</h2>
        <p className="text-sm text-zinc-500 dark:text-zinc-400">Create a company or individual account.</p>
      </div>
      <CustomerForm />
    </div>
  );
}
