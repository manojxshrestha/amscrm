import Link from "next/link";
import { notFound } from "next/navigation";
import { requirePermission, toPrincipal } from "@/lib/rbac/session";
import { getLead } from "@/lib/leads/service";
import { NotFoundError } from "@/lib/errors";
import { loadDocumentsPanel } from "@/lib/documents/panel";
import { LeadDetailPanels } from "@/components/leads/lead-detail-panels";
import { DocumentsPanel } from "@/components/documents/documents-panel";
import { formatLeadDateTime } from "@/components/leads/badges";
import { buttonVariants } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function LeadDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requirePermission("leads.view");
  const { id } = await params;

  let lead;
  try {
    lead = await getLead(id, user);
  } catch (e) {
    if (e instanceof NotFoundError) notFound();
    throw e;
  }

  const docs = await loadDocumentsPanel(toPrincipal(user), "lead", lead.id);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 text-sm text-zinc-500 dark:text-zinc-400">
            <Link href="/leads" className="hover:underline">
              Leads
            </Link>
            <span aria-hidden="true">/</span>
            <span>{lead.title}</span>
          </div>
          <h2 className="mt-1 text-lg font-semibold tracking-tight">{lead.title}</h2>
          <div className="mt-2 flex flex-wrap gap-2 text-sm text-zinc-600 dark:text-zinc-400">
            {lead.company ? <Badge variant="outline">{lead.company}</Badge> : null}
            {lead.contactName ? <Badge variant="outline">{lead.contactName}</Badge> : null}
            {lead.email ? (
              <a href={`mailto:${lead.email}`} className="text-zinc-700 underline underline-offset-2 dark:text-zinc-300">
                {lead.email}
              </a>
            ) : null}
            {lead.phone ? <span>{lead.phone}</span> : null}
          </div>
        </div>
        <div className="text-right text-sm text-zinc-500 dark:text-zinc-400">
          <p>Assigned: {lead.assignedTo?.name ?? lead.assignedTo?.email ?? "Unassigned"}</p>
          <p>Follow-up: {formatLeadDateTime(lead.followUpAt)}</p>
          <p>Created: {formatLeadDateTime(lead.createdAt)}</p>
          <Link href="/leads" className={cn(buttonVariants({ variant: "outline", size: "sm" }), "mt-2")}>
            Back to list
          </Link>
        </div>
      </div>

      {(lead.requirementNotes || lead.notes) ? (
        <div className="rounded-lg border border-zinc-200 bg-white p-4 text-sm dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100">
          {lead.requirementNotes ? (
            <div className="mb-3">
              <p className="font-medium text-zinc-800">Packaging requirement</p>
              <p className="whitespace-pre-wrap text-zinc-600 dark:text-zinc-400">{lead.requirementNotes}</p>
            </div>
          ) : null}
          {lead.notes ? (
            <div>
              <p className="font-medium text-zinc-800">Internal notes</p>
              <p className="whitespace-pre-wrap text-zinc-600 dark:text-zinc-400">{lead.notes}</p>
            </div>
          ) : null}
        </div>
      ) : null}

      <LeadDetailPanels
        lead={{
          id: lead.id,
          status: lead.status,
          priority: lead.priority,
          assignedToId: lead.assignedToId,
          assignedTo: lead.assignedTo,
          followUpAt: lead.followUpAt,
        }}
        activities={lead.activities.map((a) => ({
          id: a.id,
          type: a.type,
          title: a.title,
          description: a.description,
          createdAt: a.createdAt.toISOString(),
          user: a.user,
        }))}
        followUps={lead.followUps.map((f) => ({
          id: f.id,
          type: f.type,
          title: f.title,
          status: f.status,
          dueDate: f.dueDate.toISOString(),
          dueTime: f.dueTime,
          notes: f.notes,
          leadId: f.leadId,
        }))}
      />

      <DocumentsPanel
        entityType="lead"
        entityId={lead.id}
        documents={docs.documents}
        canUpload={docs.canUpload}
        canDelete={docs.canDelete}
      />
    </div>
  );
}
