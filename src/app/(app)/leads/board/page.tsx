import Link from "next/link";
import { requirePermission } from "@/lib/rbac/session";
import { getPipelineBoard } from "@/lib/leads/service";
import { PIPELINE_COLUMNS, statusLabel } from "@/lib/leads/constants";
import { LeadStatusBadge, PriorityBadge } from "@/components/leads/badges";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function LeadsBoardPage() {
  const user = await requirePermission("leads.view");
  const columns = await getPipelineBoard(20, user);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold tracking-tight">Pipeline board</h2>
          <p className="text-sm text-zinc-500 dark:text-zinc-400">Open leads by stage</p>
        </div>
        <div className="flex gap-2">
          <Link href="/leads" className={cn(buttonVariants({ variant: "outline", size: "sm" }))}>
            List view
          </Link>
          <Link href="/leads/new" className={cn(buttonVariants({ size: "sm" }))}>
            New lead
          </Link>
        </div>
      </div>

      <div className="grid gap-3 lg:grid-cols-6 md:grid-cols-3 sm:grid-cols-2">
        {PIPELINE_COLUMNS.map((status) => {
          const col = columns.find((c) => c.status === status);
          const items = col?.leads ?? [];

          return (
            <div key={status} className="min-w-0">
              <div className="mb-2 flex items-center justify-between">
                <p className="text-xs font-medium uppercase tracking-wide text-zinc-500">
                  {statusLabel(status)}
                </p>
                <BadgeCount count={items.length} />
              </div>
              <div className="space-y-2">
                {items.length === 0 ? (
                  <p className="rounded-md border border-dashed border-zinc-200 p-3 text-center text-xs text-zinc-400 dark:border-zinc-700">
                    Empty
                  </p>
                ) : (
                  items.map((lead) => (
                    <Link key={lead.id} href={`/leads/${lead.id}`}>
                      <Card className="transition-colors hover:border-zinc-300">
                        <CardHeader className="pb-1 p-3">
                          <CardTitle className="text-xs font-medium leading-snug text-zinc-900 dark:text-zinc-100">
                            {lead.title}
                          </CardTitle>
                        </CardHeader>
                        <CardContent className="space-y-1 p-3 pt-0">
                          {lead.company ? (
                            <p className="truncate text-xs text-zinc-500">{lead.company}</p>
                          ) : null}
                          <div className="flex flex-wrap gap-1">
                            <PriorityBadge priority={lead.priority} />
                          </div>
                        </CardContent>
                      </Card>
                    </Link>
                  ))
                )}
              </div>
            </div>
          );
        })}
      </div>

      <div className="flex flex-wrap gap-2">
        {PIPELINE_COLUMNS.map((s) => (
          <LeadStatusBadge key={s} status={s} />
        ))}
      </div>
    </div>
  );
}

function BadgeCount({ count }: { count: number }) {
  return (
    <span className="rounded-full bg-zinc-100 px-2 py-0.5 text-xs tabular-nums text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
      {count}
    </span>
  );
}
