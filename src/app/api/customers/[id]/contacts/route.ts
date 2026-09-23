import { NextRequest } from "next/server";
import { z } from "zod";
import { apiSuccess, createApiHandler, getRequestId } from "@/lib/api";
import { ValidationError } from "@/lib/errors";
import { requirePermission } from "@/lib/rbac/session";
import { createContact } from "@/lib/customers/service";
import { createContactSchema } from "@/lib/customers/schemas";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

export const POST = createApiHandler<Ctx>(async (req: NextRequest, ctx) => {
  const requestId = getRequestId(req);
  const user = await requirePermission("contacts.create");
  const { id } = await ctx.params;

  const body = await req.json();
  const parsed = createContactSchema.safeParse(body);
  if (!parsed.success) {
    throw new ValidationError("Invalid contact", z.treeifyError(parsed.error));
  }

  const contact = await createContact(id, parsed.data, user);
  return apiSuccess(contact, requestId, { status: 201 });
});
