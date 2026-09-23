import { NextRequest } from "next/server";
import { z } from "zod";
import { apiSuccess, createApiHandler, getRequestId } from "@/lib/api";
import { ValidationError } from "@/lib/errors";
import { requirePermission } from "@/lib/rbac/session";
import { getCustomer, updateCustomer } from "@/lib/customers/service";
import { updateCustomerSchema } from "@/lib/customers/schemas";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

export const GET = createApiHandler<Ctx>(async (req: NextRequest, ctx) => {
  const requestId = getRequestId(req);
  const user = await requirePermission("customers.view");
  const { id } = await ctx.params;
  const customer = await getCustomer(id, user);
  return apiSuccess(customer, requestId);
});

export const PATCH = createApiHandler<Ctx>(async (req: NextRequest, ctx) => {
  const requestId = getRequestId(req);
  const actor = await requirePermission("customers.update");
  const { id } = await ctx.params;

  const body = await req.json();
  const parsed = updateCustomerSchema.safeParse(body);
  if (!parsed.success) {
    throw new ValidationError("Invalid customer data", z.treeifyError(parsed.error));
  }

  const customer = await updateCustomer(id, parsed.data, actor);
  return apiSuccess(customer, requestId);
});
