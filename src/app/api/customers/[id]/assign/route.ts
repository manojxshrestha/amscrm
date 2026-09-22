import { NextRequest } from "next/server";
import { z } from "zod";
import { apiSuccess, createApiHandler, getRequestId } from "@/lib/api";
import { ValidationError } from "@/lib/errors";
import { requirePermission } from "@/lib/rbac/session";
import { assignCustomer } from "@/lib/customers/service";
import { assignCustomerSchema } from "@/lib/customers/schemas";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

export const POST = createApiHandler<Ctx>(async (req: NextRequest, ctx) => {
  const requestId = getRequestId(req);
  const actor = await requirePermission("customers.update");
  const { id } = await ctx.params;

  const body = await req.json();
  const parsed = assignCustomerSchema.safeParse(body);
  if (!parsed.success) {
    throw new ValidationError("Invalid assignment", z.treeifyError(parsed.error));
  }

  const customer = await assignCustomer(id, parsed.data, { id: actor.id });
  return apiSuccess(customer, requestId);
});
