import { NextRequest } from "next/server";
import { z } from "zod";
import { apiSuccess, createApiHandler, getRequestId } from "@/lib/api";
import { ValidationError } from "@/lib/errors";
import { requirePermission } from "@/lib/rbac/session";
import { createFollowUp, listFollowUps } from "@/lib/leads/service";
import { createFollowUpSchema } from "@/lib/leads/schemas";

export const dynamic = "force-dynamic";

const listQuerySchema = z.object({
  status: z.string().optional(),
  leadId: z.string().optional(),
  assignedToId: z.string().optional(),
  dueToday: z.coerce.boolean().optional(),
});

export const GET = createApiHandler(async (req: NextRequest) => {
  const requestId = getRequestId(req);
  const actor = await requirePermission("leads.view");

  const url = new URL(req.url);
  const parsed = listQuerySchema.safeParse(Object.fromEntries(url.searchParams));
  if (!parsed.success) {
    throw new ValidationError("Invalid query", z.treeifyError(parsed.error));
  }

  const now = new Date();
  let dueOnOrBefore: Date | undefined;
  if (parsed.data.dueToday) {
    const end = new Date(now);
    end.setHours(23, 59, 59, 999);
    dueOnOrBefore = end;
  }

  const items = await listFollowUps(
    {
      status: parsed.data.status,
      leadId: parsed.data.leadId,
      assignedToId: parsed.data.assignedToId,
      dueOnOrBefore,
    },
    actor,
  );

  return apiSuccess({ items, total: items.length }, requestId);
});

export const POST = createApiHandler(async (req: NextRequest) => {
  const requestId = getRequestId(req);
  const actor = await requirePermission("leads.update");

  const body = await req.json();
  const parsed = createFollowUpSchema.safeParse(body);
  if (!parsed.success) {
    throw new ValidationError("Invalid follow-up", z.treeifyError(parsed.error));
  }

  const followUp = await createFollowUp(parsed.data, actor);
  return apiSuccess(followUp, requestId, { status: 201 });
});
