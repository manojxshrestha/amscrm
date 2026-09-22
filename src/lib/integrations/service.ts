import "server-only";
import { createHash } from "node:crypto";
import { Prisma } from "@prisma/client";

import { prisma } from "@/lib/prisma";
import type { WebsiteEnquiryInput } from "@/lib/integrations/schemas";

export type EnquiryResult = {
  ok: true;
  leadId: string;
  /// true when this exact idempotency key was already processed
  deduplicated: boolean;
  /// true when a recent lead with the same email already existed
  duplicateOfExisting: boolean;
};

export type EnquiryRejection = {
  ok: false;
  reason: "honeypot";
};

function hashPayload(raw: string): string {
  return createHash("sha256").update(raw).digest("hex");
}

function buildRequirementNotes(input: WebsiteEnquiryInput): string {
  const lines: string[] = [`Website enquiry:\n${input.message}`];
  if (input.productCategory) lines.push(`Category: ${input.productCategory}`);
  if (input.productType) lines.push(`Type: ${input.productType}`);
  if (input.quantity !== undefined) lines.push(`Quantity: ${input.quantity}`);
  if (input.lengthMm || input.widthMm || input.heightMm) {
    lines.push(`Dimensions (mm): ${input.lengthMm ?? "?"} × ${input.widthMm ?? "?"} × ${input.heightMm ?? "?"}`);
  }
  if (input.requiredBy) lines.push(`Required by: ${input.requiredBy.toISOString().slice(0, 10)}`);
  return lines.join("\n");
}

/**
 * Process a signed website enquiry:
 * 1. Honeypot → accept but drop (no lead).
 * 2. Idempotency-Key → unique WebhookEvent row; replays return original leadId.
 * 3. Duplicate email within 24h → link to existing lead instead of creating a second.
 * 4. Otherwise create a new lead (source=website, status=new, unassigned).
 */
export async function processWebsiteEnquiry(
  input: WebsiteEnquiryInput,
  meta: { rawBody: string; signatureTs?: number; ip?: string },
): Promise<EnquiryResult | EnquiryRejection> {
  /// Bots fill the honeypot field — silently accept and drop.
  if (input.website) {
    return { ok: false, reason: "honeypot" };
  }

  const payloadHash = hashPayload(meta.rawBody);
  const idempotencyKey = input.requestId ?? payloadHash;

  // Idempotency: claim the key first (unique constraint).
  let event;
  try {
    event = await prisma.webhookEvent.create({
      data: {
        idempotencyKey,
        signatureTs: meta.signatureTs,
        ip: meta.ip,
        payloadHash,
        status: "accepted",
      },
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      const existing = await prisma.webhookEvent.findUnique({
        where: { idempotencyKey },
      });
      if (existing?.leadId) {
        return {
          ok: true,
          leadId: existing.leadId,
          deduplicated: true,
          duplicateOfExisting: existing.status === "duplicate",
        };
      }
      // Key claimed but no lead (e.g. prior honeypot/rejection) — treat as processed.
      return { ok: true, leadId: "", deduplicated: true, duplicateOfExisting: false };
    }
    throw error;
  }

  // Duplicate detection: same email enquired in the last 24h.
  let existingLeadId: string | null = null;
  if (input.email) {
    const since = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const recent = await prisma.lead.findFirst({
      where: {
        deletedAt: null,
        email: input.email,
        source: "website",
        createdAt: { gte: since },
      },
      orderBy: { createdAt: "desc" },
      select: { id: true },
    });
    existingLeadId = recent?.id ?? null;
  }

  if (existingLeadId) {
    await prisma.webhookEvent.update({
      where: { id: event.id },
      data: { leadId: existingLeadId, status: "duplicate" },
    });
    return { ok: true, leadId: existingLeadId, deduplicated: false, duplicateOfExisting: true };
  }

  const title = input.company
    ? `Website enquiry — ${input.company}`
    : `Website enquiry — ${input.name}`;

  const lead = await prisma.lead.create({
    data: {
      title,
      status: "new",
      source: "website",
      priority: "medium",
      contactName: input.name,
      email: input.email ?? null,
      phone: input.phone ?? null,
      company: input.company ?? null,
      requirementNotes: buildRequirementNotes(input),
      /// createdById left null — no CRM user created this lead.
      activities: {
        create: {
          type: "created",
          title: "Lead created from website enquiry",
          description: `Signed webhook accepted${meta.ip ? ` from ${meta.ip}` : ""}`,
        },
      },
    },
    select: { id: true },
  });

  await prisma.webhookEvent.update({
    where: { id: event.id },
    data: { leadId: lead.id, status: "accepted" },
  });

  return { ok: true, leadId: lead.id, deduplicated: false, duplicateOfExisting: false };
}
