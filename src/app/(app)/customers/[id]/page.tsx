import Link from "next/link";
import { notFound } from "next/navigation";
import { requirePermission, toPrincipal } from "@/lib/rbac/session";
import { getCustomer } from "@/lib/customers/service";
import { NotFoundError } from "@/lib/errors";
import { loadDocumentsPanel } from "@/lib/documents/panel";
import { CustomerDetailPanels } from "@/components/customers/customer-detail-panels";
import { DocumentsPanel } from "@/components/documents/documents-panel";
import {
  CustomerStatusBadge,
  CustomerTypeBadge,
  formatCustomerDateTime,
} from "@/components/customers/badges";
import { buttonVariants } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function CustomerDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requirePermission("customers.view");
  const { id } = await params;

  let customer;
  try {
    customer = await getCustomer(id, user);
  } catch (e) {
    if (e instanceof NotFoundError) notFound();
    throw e;
  }

  const docs = await loadDocumentsPanel(toPrincipal(user), "customer", customer.id);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 text-sm text-zinc-500 dark:text-zinc-400">
            <Link href="/customers" className="hover:underline">
              Customers
            </Link>
            <span aria-hidden="true">/</span>
            <span>{customer.name}</span>
          </div>
          <h2 className="mt-1 text-lg font-semibold tracking-tight">{customer.name}</h2>
          <div className="mt-2 flex flex-wrap gap-2 text-sm text-zinc-600 dark:text-zinc-400">
            <CustomerStatusBadge status={customer.status} />
            <CustomerTypeBadge type={customer.type} />
            {customer.industry ? <Badge variant="outline">{customer.industry}</Badge> : null}
            {customer.email ? (
              <a href={`mailto:${customer.email}`} className="text-zinc-700 underline underline-offset-2 dark:text-zinc-300">
                {customer.email}
              </a>
            ) : null}
            {customer.phone ? <span>{customer.phone}</span> : null}
          </div>
        </div>
        <div className="text-right text-sm text-zinc-500 dark:text-zinc-400">
          <p>
            Assigned:{" "}
            {customer.assignedTo?.name ?? customer.assignedTo?.email ?? "Unassigned"}
          </p>
          <p>Created: {formatCustomerDateTime(customer.createdAt)}</p>
          <p>Updated: {formatCustomerDateTime(customer.updatedAt)}</p>
          <Link
            href="/customers"
            className={cn(buttonVariants({ variant: "outline", size: "sm" }), "mt-2")}
          >
            Back to list
          </Link>
        </div>
      </div>

      {customer.notes ? (
        <div className="rounded-lg border border-zinc-200 bg-white p-4 text-sm dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100">
          <p className="font-medium text-zinc-800">Internal notes</p>
          <p className="whitespace-pre-wrap text-zinc-600 dark:text-zinc-400">{customer.notes}</p>
        </div>
      ) : null}

      <CustomerDetailPanels
        customer={{
          id: customer.id,
          status: customer.status,
          assignedToId: customer.assignedToId,
          assignedTo: customer.assignedTo,
          billingAddressLine1: customer.billingAddressLine1,
          billingCity: customer.billingCity,
          billingPostalCode: customer.billingPostalCode,
          billingCountry: customer.billingCountry,
          deliveryAddressLine1: customer.deliveryAddressLine1,
          deliveryCity: customer.deliveryCity,
          deliveryPostalCode: customer.deliveryPostalCode,
          deliveryCountry: customer.deliveryCountry,
        }}
        contacts={customer.contacts.map((c) => ({
          id: c.id,
          firstName: c.firstName,
          lastName: c.lastName,
          email: c.email,
          phone: c.phone,
          role: c.role,
          isPrimary: c.isPrimary,
        }))}
        activities={customer.activities.map((a) => ({
          id: a.id,
          type: a.type,
          title: a.title,
          description: a.description,
          createdAt: a.createdAt.toISOString(),
          user: a.user,
        }))}
        leads={customer.leads.map((l) => ({
          id: l.id,
          title: l.title,
          status: l.status,
          priority: l.priority,
          createdAt: l.createdAt.toISOString(),
        }))}
      />

      <DocumentsPanel
        entityType="customer"
        entityId={customer.id}
        documents={docs.documents}
        canUpload={docs.canUpload}
        canDelete={docs.canDelete}
      />
    </div>
  );
}
