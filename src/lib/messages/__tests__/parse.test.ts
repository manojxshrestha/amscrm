import { describe, expect, it } from "vitest";

import { parseMetaWebhook } from "@/lib/messages/parse";

const facebookPayload = {
  object: "page",
  entry: [
    {
      id: "PAGE_ID",
      time: 1727000000000,
      messaging: [
        {
          sender: { id: "PSID_123" },
          recipient: { id: "PAGE_ID" },
          timestamp: 1727000000000,
          message: { mid: "mid.abc", text: "Need 5000 boxes" },
        },
      ],
    },
  ],
};

const instagramPayload = {
  object: "instagram",
  entry: [
    {
      id: "IG_ID",
      time: 1727000000000,
      messaging: [
        {
          sender: { id: "IGSID_1" },
          recipient: { id: "PAGE_ID" },
          message: { mid: "ig.mid", text: "Hello from IG" },
        },
      ],
    },
  ],
};

const whatsappPayload = {
  object: "whatsapp_business_account",
  entry: [
    {
      id: "WABA",
      changes: [
        {
          field: "messages",
          value: {
            messaging_product: "whatsapp",
            contacts: [
              { wa_id: "35799123456", profile: { name: "Maria P." } },
            ],
            messages: [
              {
                from: "35799123456",
                id: "wamid.HASH",
                timestamp: "1727000000",
                type: "text",
                text: { body: "Quote for cartons?" },
              },
            ],
          },
        },
      ],
    },
  ],
};

describe("parseMetaWebhook", () => {
  it("parses Facebook Messenger messages", () => {
    const out = parseMetaWebhook(facebookPayload);
    expect(out).toHaveLength(1);
    expect(out[0]).toMatchObject({
      channel: "facebook",
      channelThreadId: "PSID_123",
      channelMessageId: "mid.abc",
      body: "Need 5000 boxes",
      contentType: "text",
    });
  });

  it("parses Instagram messages", () => {
    const out = parseMetaWebhook(instagramPayload);
    expect(out).toHaveLength(1);
    expect(out[0].channel).toBe("instagram");
    expect(out[0].body).toBe("Hello from IG");
  });

  it("parses WhatsApp Cloud API with contact profile", () => {
    const out = parseMetaWebhook(whatsappPayload);
    expect(out).toHaveLength(1);
    expect(out[0]).toMatchObject({
      channel: "whatsapp",
      channelThreadId: "35799123456",
      channelMessageId: "wamid.HASH",
      body: "Quote for cartons?",
      contactName: "Maria P.",
      phone: "35799123456",
    });
    expect(out[0].sentAtMs).toBe(1727000000000);
  });

  it("skips echo messages", () => {
    const out = parseMetaWebhook({
      object: "page",
      entry: [
        {
          messaging: [
            {
              sender: { id: "PAGE" },
              message: { mid: "m1", text: "reply", is_echo: true },
            },
          ],
        },
      ],
    });
    expect(out).toHaveLength(0);
  });

  it("returns empty for unknown shapes", () => {
    expect(parseMetaWebhook(null)).toEqual([]);
    expect(parseMetaWebhook({ object: "unknown" })).toEqual([]);
    expect(parseMetaWebhook("nope")).toEqual([]);
  });
});
