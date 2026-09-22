import { NextRequest } from "next/server";
import { z } from "zod";

import { apiSuccess, createApiHandler, getRequestId } from "@/lib/api";
import { ValidationError } from "@/lib/errors";
import { requireSessionUser, toPrincipal } from "@/lib/rbac/session";
import { listDocuments, uploadDocument } from "@/lib/documents/service";
import { listDocumentsQuerySchema, uploadDocumentMetaSchema } from "@/lib/documents/schemas";

export const dynamic = "force-dynamic";

export const GET = createApiHandler(async (req: NextRequest) => {
  const requestId = getRequestId(req);
  const user = await requireSessionUser();

  const url = new URL(req.url);
  const parsed = listDocumentsQuerySchema.safeParse(Object.fromEntries(url.searchParams));
  if (!parsed.success) {
    throw new ValidationError("Invalid query", z.treeifyError(parsed.error));
  }

  const items = await listDocuments(parsed.data, toPrincipal(user));
  return apiSuccess({ items }, requestId);
});

export const POST = createApiHandler(async (req: NextRequest) => {
  const requestId = getRequestId(req);
  const user = await requireSessionUser();

  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    throw new ValidationError("Expected multipart form data");
  }

  const meta = uploadDocumentMetaSchema.safeParse({
    entityType: form.get("entityType"),
    entityId: form.get("entityId"),
    category: form.get("category") || null,
  });
  if (!meta.success) {
    throw new ValidationError("Invalid upload metadata", z.treeifyError(meta.error));
  }

  const file = form.get("file");
  if (!(file instanceof File)) {
    throw new ValidationError("Missing file");
  }

  const bytes = new Uint8Array(await file.arrayBuffer());
  const doc = await uploadDocument(meta.data, file.name, bytes, {
    id: user.id,
    principal: toPrincipal(user),
  });

  return apiSuccess(doc, requestId, { status: 201 });
});
