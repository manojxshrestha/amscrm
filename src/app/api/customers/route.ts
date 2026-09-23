import { NextRequest } from "next/server";
import { z } from "zod";
import { apiSuccess, createApiHandler, getRequestId } from "@/lib/api";
import { ValidationError } from "@/lib/errors";
import { requirePermission } from "@/lib/rbac/session";
import { createCustomer, listCustomers } from "@/lib/customers/service";
import { createCustomerSchema, listCustomersQuerySchema } from "@/lib/customers/schemas";

export const dynamic = "force-dynamic";

export const GET = createApiHandler(async (req: NextRequest) => {
  const requestId = getRequestId(req);
  const user = await requirePermission("customers.view");

  const url = new URL(req.url);
  const parsed = listCustomersQuerySchema.safeParse(Object.fromEntries(url.searchParams));
  if (!parsed.success) {
    throw new ValidationError("Invalid query", z.treeifyError(parsed.error));
  }

  const result = await listCustomers(parsed.data, user);
  return apiSuccess(result, requestId);
});

export const POST = createApiHandler(async (req: NextRequest) => {
  const requestId = getRequestId(req);
  const actor = await requirePermission("customers.create");

  const body = await req.json();
  const parsed = createCustomerSchema.safeParse(body);
  if (!parsed.success) {
    throw new ValidationError("Invalid customer data", z.treeifyError(parsed.error));
  }

  const customer = await createCustomer(parsed.data, actor);
  return apiSuccess(customer, requestId, { status: 201 });
});
