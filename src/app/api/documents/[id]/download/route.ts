import { NextRequest, NextResponse } from "next/server";
import { createApiHandler, getRequestId } from "@/lib/api";
import { requireSessionUser, toPrincipal } from "@/lib/rbac/session";
import { getDocumentForDownload } from "@/lib/documents/service";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }> };

/** RFC 5987 filename for Content-Disposition (ASCII fallback + UTF-8 form). */
function contentDisposition(fileName: string): string {
  const ascii = fileName.replace(/[^\x20-\x7e]/g, "_").replace(/["\\]/g, "_");
  const encoded = encodeURIComponent(fileName);
  return `attachment; filename="${ascii}"; filename*=UTF-8''${encoded}`;
}

export const GET = createApiHandler(async (req: NextRequest, ctx: Params) => {
  getRequestId(req);
  const user = await requireSessionUser();
  const { id } = await ctx.params;

  const file = await getDocumentForDownload(id, toPrincipal(user));
  const body = new Uint8Array(file.data);

  return new NextResponse(body.buffer, {
    status: 200,
    headers: {
      "content-type": file.mimeType,
      "content-length": String(file.sizeBytes),
      "content-disposition": contentDisposition(file.fileName),
      "cache-control": "private, no-store",
      "x-content-type-options": "nosniff",
    },
  });
});
