import { beforeEach, describe, expect, it, vi } from "vitest";
import { Prisma } from "@prisma/client";

const webhookEventCreate = vi.fn();
const webhookEventFindUnique = vi.fn();
const webhookEventUpdate = vi.fn();
const leadFindFirst = vi.fn();
const leadCreate = vi.fn();

vi.mock("@/lib/prisma", () => ({
  prisma: {
    webhookEvent: {
      create: (...args: unknown[]) => webhookEventCreate(...args),
      findUnique: (...args: unknown[]) => webhookEventFindUnique(...args),
      update: (...args: unknown[]) => webhookEventUpdate(...args),
    },
    lead: {
      findFirst: (...args: unknown[]) => leadFindFirst(...args),
      create: (...args: unknown[]) => leadCreate(...args),
    },
  },
}));

import { processWebsiteEnquiry } from "@/lib/integrations/service";
import type { WebsiteEnquiryInput } from "@/lib/integrations/schemas";

const baseInput: WebsiteEnquiryInput = {
  name: "Maria Georgiou",
  company: undefined,
  email: "maria@example.com",
  phone: undefined,
  message: "Need 5000 custom boxes",
  productCategory: undefined,
  productType: undefined,
  quantity: undefined,
  lengthMm: undefined,
  widthMm: undefined,
  heightMm: undefined,
  requiredBy: undefined,
  website: undefined,
};

const baseMeta = { rawBody: JSON.stringify(baseInput), ip: "1.2.3.4" };

function p2002(): Error {
  const err = new Prisma.PrismaClientKnownRequestError("Unique constraint", {
    code: "P2002",
    clientVersion: "test",
  });
  return err;
}

beforeEach(() => {
  vi.clearAllMocks();
  webhookEventCreate.mockResolvedValue({ id: "evt_1" });
  webhookEventFindUnique.mockResolvedValue(null);
  webhookEventUpdate.mockResolvedValue({});
  leadFindFirst.mockResolvedValue(null);
  leadCreate.mockResolvedValue({ id: "lead_new" });
});

describe("processWebsiteEnquiry", () => {
  it("drops honeypot submissions without creating a lead", async () => {
    const result = await processWebsiteEnquiry(
      { ...baseInput, website: "bot" },
      baseMeta,
    );
    expect(result).toEqual({ ok: false, reason: "honeypot" });
    expect(leadCreate).not.toHaveBeenCalled();
    expect(webhookEventCreate).not.toHaveBeenCalled();
  });

  it("creates a lead and links the webhook event on first delivery", async () => {
    const result = await processWebsiteEnquiry(baseInput, baseMeta);
    expect(result).toMatchObject({
      ok: true,
      leadId: "lead_new",
      deduplicated: false,
      duplicateOfExisting: false,
    });
    expect(webhookEventCreate).toHaveBeenCalledTimes(1);
    expect(leadCreate).toHaveBeenCalledTimes(1);
    expect(webhookEventUpdate).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: "evt_1" },
        data: { leadId: "lead_new", status: "accepted" },
      }),
    );
  });

  it("returns original leadId on idempotent replay (P2002)", async () => {
    webhookEventCreate.mockRejectedValueOnce(p2002());
    webhookEventFindUnique.mockResolvedValueOnce({
      id: "evt_1",
      leadId: "lead_existing",
      status: "accepted",
    });

    const result = await processWebsiteEnquiry(baseInput, baseMeta);
    expect(result).toMatchObject({
      ok: true,
      leadId: "lead_existing",
      deduplicated: true,
      duplicateOfExisting: false,
    });
    expect(leadCreate).not.toHaveBeenCalled();
  });

  it("links to existing recent lead with same email (duplicate detection)", async () => {
    leadFindFirst.mockResolvedValueOnce({ id: "lead_recent" });

    const result = await processWebsiteEnquiry(baseInput, baseMeta);
    expect(result).toMatchObject({
      ok: true,
      leadId: "lead_recent",
      deduplicated: false,
      duplicateOfExisting: true,
    });
    expect(leadCreate).not.toHaveBeenCalled();
    expect(webhookEventUpdate).toHaveBeenCalledWith(
      expect.objectContaining({
        data: { leadId: "lead_recent", status: "duplicate" },
      }),
    );
  });

  it("skips duplicate lookup when no email is present", async () => {
    const result = await processWebsiteEnquiry(
      { ...baseInput, email: undefined, phone: "+35799123456" },
      baseMeta,
    );
    expect(result).toMatchObject({ ok: true, leadId: "lead_new" });
    expect(leadFindFirst).not.toHaveBeenCalled();
  });
});
