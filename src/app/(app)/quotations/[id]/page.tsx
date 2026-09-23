import Link from "next/link";

import { requirePermission, toPrincipal } from "@/lib/rbac/session";
import { getQuote } from "@/lib/quotations/service";
import { isFinalQuoteStatus } from "@/lib/quotations/constants";
import { loadDocumentsPanel } from "@/lib/documents/panel";
import { prisma } from "@/lib/prisma";
import { QuotationForm } from "@/components/quotations/quotation-form";
import { DocumentsPanel } from "@/components/documents/documents-panel";
import {
  QuoteHeaderPanel,
  QuoteHistoryPanel,
  QuoteItemsPanel,
} from "@/components/quotations/quotation-detail-panels";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function QuotationDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requirePermission("quotations.view");
  const { id } = await params;
  const quote = await getQuote(id, user);
  const editable = !isFinalQuoteStatus(quote.status);
  const docs = await loadDocumentsPanel(toPrincipal(user), "quotation", quote.id);

  const [customers, products] = await Promise.all([
    prisma.customer.findMany({
      where: { deletedAt: null },
      orderBy: { name: "asc" },
      select: {
        id: true,
        name: true,
        contacts: {
          orderBy: [{ isPrimary: "desc" }, { firstName: "asc" }],
          select: { id: true, firstName: true, lastName: true },
        },
      },
    }),
    prisma.product.findMany({
      where: { deletedAt: null, isActive: true },
      orderBy: { name: "asc" },
      select: { id: true, sku: true, name: true, priceEur: true },
    }),
  ]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold tracking-tight">{quote.quoteNumber}</h2>
          <p className="text-sm text-zinc-500 dark:text-zinc-400">Quotation detail</p>
        </div>
        <div className="flex items-center gap-2">
          <Link href="/quotations" className={cn(buttonVariants({ variant: "outline", size: "sm" }))}>
            Back to quotations
          </Link>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="space-y-6">
          <QuoteHeaderPanel quote={quote} />
          <QuoteItemsPanel quote={quote} />
        </div>
        <div className="space-y-6">
          <QuoteHistoryPanel quote={quote} />
          <DocumentsPanel
            entityType="quotation"
            entityId={quote.id}
            documents={docs.documents}
            canUpload={docs.canUpload}
            canDelete={docs.canDelete}
          />
          {editable ? (
            <div className="rounded-lg border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
              <h3 className="mb-3 text-sm font-semibold text-zinc-900 dark:text-zinc-100">Edit quotation</h3>
              <QuotationForm
                mode="edit"
                quoteId={quote.id}
                customers={customers}
                products={products}
                defaultValues={{
                  customerId: quote.customerId,
                  contactId: quote.contactId ?? undefined,
                  leadId: quote.leadId ?? undefined,
                  assignedToId: quote.assignedToId ?? undefined,
                  currency: quote.currency,
                  taxRatePercent: Number(quote.taxRatePercent),
                  notes: quote.notes ?? undefined,
                  internalNotes: quote.internalNotes ?? undefined,
                  terms: quote.terms ?? undefined,
                  validUntil: quote.validUntil
                    ? quote.validUntil.toISOString().slice(0, 10)
                    : undefined,
                  items: quote.items.map((item) => ({
                    productId: item.productId,
                    description: item.description,
                    quantity: item.quantity,
                    unitPrice: Number(item.unitPrice),
                    discountPercent: Number(item.discountPercent),
                    specification:
                      item.specification && typeof item.specification === "object"
                        ? (item.specification as Record<string, unknown>)
                        : undefined,
                    sortOrder: item.sortOrder,
                  })),
                }}
              />
            </div>
          ) : (
            <div className="rounded-lg border border-zinc-200 bg-zinc-50 p-4 text-sm text-zinc-600 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-400">
              This quotation is in a terminal status and cannot be edited. Create a new
              quotation if terms have changed. Revision history is preserved above.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
