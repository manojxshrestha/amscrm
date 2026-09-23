import { NextRequest } from "next/server";
import { z } from "zod";

import { apiSuccess, createApiHandler, getRequestId } from "@/lib/api";
import { ValidationError } from "@/lib/errors";
import { requirePermission } from "@/lib/rbac/session";
import { getQuote } from "@/lib/quotations/service";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

const createActivitySchema = z.object({
  type: z.string().trim().min(1).max(50).default("note"),
  title: z.string().trim().min(1).max(200),
  description: z.string().trim().max(2000).optional().transform((v) => (v === "" ? undefined : v)),
});

type Params = { params: Promise<{ id: string }> };

export const GET = createApiHandler(async (req: NextRequest, ctx: Params) => {
  const requestId = getRequestId(req);
  const user = await requirePermission("quotations.view");
  const { id } = await ctx.params;

  await getQuote(id, user);
  const activities = await prisma.quoteActivity.findMany({
    where: { quoteId: id },
    orderBy: { createdAt: "desc" },
    include: { user: { select: { id: true, name: true, email: true } } },
    take: 200,
  });
  return apiSuccess(activities, requestId);
});

export const POST = createApiHandler(async (req: NextRequest, ctx: Params) => {
  const requestId = getRequestId(req);
  const actor = await requirePermission("quotations.update");
  const { id } = await ctx.params;

  await getQuote(id, actor);
  const body = await req.json();
  const parsed = createActivitySchema.safeParse(body);
  if (!parsed.success) {
    throw new ValidationError("Invalid activity data", z.treeifyError(parsed.error));
  }

  const activity = await prisma.quoteActivity.create({
    data: {
      quoteId: id,
      type: parsed.data.type,
      title: parsed.data.title,
      description: parsed.data.description,
      userId: actor.id,
    },
    include: { user: { select: { id: true, name: true, email: true } } },
  });
  return apiSuccess(activity, requestId, { status: 201 });
});
