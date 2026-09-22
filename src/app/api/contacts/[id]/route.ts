import { NextRequest } from "next/server";
import { z } from "zod";
import { apiSuccess, createApiHandler, getRequestId } from "@/lib/api";
import { ValidationError } from "@/lib/errors";
import { requirePermission } from "@/lib/rbac/session";
import { deleteContact, updateContact } from "@/lib/customers/service";
import { updateContactSchema } from "@/lib/customers/schemas";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

export const PATCH = createApiHandler<Ctx>(async (req: NextRequest, ctx) => {
  const requestId = getRequestId(req);
  await requirePermission("contacts.update");
  const { id } = await ctx.params;

  const body = await req.json();
  const parsed = updateContactSchema.safeParse(body);
  if (!parsed.success) {
    throw new ValidationError("Invalid contact", z.treeifyError(parsed.error));
  }

  const contact = await updateContact(id, parsed.data);
  return apiSuccess(contact, requestId);
});

export const DELETE = createApiHandler<Ctx>(async (req: NextRequest, ctx) => {
  const requestId = getRequestId(req);
  await requirePermission("contacts.delete");
  const { id } = await ctx.params;

  await deleteContact(id);
  return apiSuccess({ deleted: true, id }, requestId);
});
