import type { MessageChannel, MessageContentType } from "@/lib/messages/constants";
import { normalizePhone } from "@/lib/messages/phone";

export type ParsedInboundMessage = {
  channel: MessageChannel;
  /** Platform thread id: PSID / WhatsApp phone / IG id */
  channelThreadId: string;
  /** Unique platform message id when present (idempotency) */
  channelMessageId: string | null;
  body: string;
  contentType: MessageContentType;
  contactName?: string | null;
  phone?: string | null;
  contactAvatarUrl?: string | null;
  /** Epoch ms when available */
  sentAtMs?: number | null;
  /** Message object for audit payload (not the whole webhook) */
  payload?: unknown;
};

function asRecord(v: unknown): Record<string, unknown> | null {
  return v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : null;
}

function str(v: unknown): string | null {
  return typeof v === "string" && v.length > 0 ? v : null;
}

function bodyForMessageType(msg: Record<string, unknown>): { body: string; contentType: MessageContentType } {
  const type = str(msg.type) ?? "text";
  // Messenger/IG: message.text is a plain string. WhatsApp: message.text = { body }.
  if (type === "text" || msg.text !== undefined) {
    if (typeof msg.text === "string" && msg.text.length > 0) {
      return { body: msg.text, contentType: "text" };
    }
    const text = asRecord(msg.text);
    if (text && str(text.body)) {
      return { body: str(text.body)!, contentType: "text" };
    }
  }
  const image = asRecord(msg.image);
  if (image) {
    const caption = str(image.caption);
    return { body: caption ?? "[Image]", contentType: "image" };
  }
  const doc = asRecord(msg.document) ?? asRecord(msg.audio) ?? asRecord(msg.video);
  if (doc) {
    const caption = str(doc.caption) ?? str(doc.filename);
    return { body: caption ?? `[${type}]`, contentType: "file" };
  }
  if (asRecord(msg.location)) return { body: "[Location]", contentType: "other" };
  if (asRecord(msg.sticker)) return { body: "[Sticker]", contentType: "other" };
  if (asRecord(msg.button)) {
    const b = asRecord(msg.button);
    return { body: str(b?.text) ?? "[Button]", contentType: "text" };
  }
  // Messenger attachments
  const att = msg.attachments;
  if (Array.isArray(att) && att.length > 0) {
    const first = asRecord(att[0]);
    const payload = asRecord(first?.payload);
    const url = str(payload?.url);
    return { body: url ? `[Attachment](${url})` : "[Attachment]", contentType: "other" };
  }
  return { body: `[${type || "message"}]`, contentType: "other" };
}

function parseMessagingEvent(
  channel: MessageChannel,
  event: Record<string, unknown>,
): ParsedInboundMessage | null {
  const message = asRecord(event.message);
  if (!message) return null;
  // Skip echoes of our own outbound (reserved for future outbound support)
  if (message.is_echo === true) return null;

  const sender = asRecord(event.sender);
  const threadId = str(sender?.id);
  if (!threadId) return null;

  const { body, contentType } = bodyForMessageType(message);
  if (!body) return null;

  const timestamp = typeof event.timestamp === "number" ? event.timestamp : null;

  return {
    channel,
    channelThreadId: threadId,
    channelMessageId: str(message.mid) ?? str(message.id),
    body,
    contentType,
    contactName: null,
    phone: channel === "whatsapp" ? normalizePhone(threadId) : null,
    contactAvatarUrl: null,
    sentAtMs: timestamp,
    payload: message,
  };
}

function parseFacebookInstagram(payload: Record<string, unknown>): ParsedInboundMessage[] {
  const object = str(payload.object);
  const channel: MessageChannel = object === "instagram" ? "instagram" : "facebook";
  const entries = Array.isArray(payload.entry) ? payload.entry : [];
  const out: ParsedInboundMessage[] = [];

  for (const rawEntry of entries) {
    const entry = asRecord(rawEntry);
    if (!entry) continue;
    const messaging = Array.isArray(entry.messaging) ? entry.messaging : [];
    for (const rawEvent of messaging) {
      const event = asRecord(rawEvent);
      if (!event) continue;
      const parsed = parseMessagingEvent(channel, event);
      if (parsed) out.push(parsed);
    }
    // Instagram also uses entry[].changes[].value sometimes — skip non-messaging
  }
  return out;
}

function parseWhatsApp(payload: Record<string, unknown>): ParsedInboundMessage[] {
  const entries = Array.isArray(payload.entry) ? payload.entry : [];
  const out: ParsedInboundMessage[] = [];

  for (const rawEntry of entries) {
    const entry = asRecord(rawEntry);
    if (!entry) continue;
    const changes = Array.isArray(entry.changes) ? entry.changes : [];
    for (const rawChange of changes) {
      const change = asRecord(rawChange);
      const value = asRecord(change?.value);
      if (!value) continue;
      const field = str(change?.field);
      if (field && field !== "messages") continue;

      const contacts = Array.isArray(value.contacts) ? value.contacts : [];
      const contactByName = new Map<string, { name?: string | null; avatar?: string | null; wa_id?: string | null }>();
      for (const c of contacts) {
        const rec = asRecord(c);
        if (!rec) continue;
        const profile = asRecord(rec.profile);
        const waId = str(rec.wa_id);
        if (waId) {
          contactByName.set(waId, {
            name: str(profile?.name),
            avatar: null,
            wa_id: waId,
          });
        }
      }

      const messages = Array.isArray(value.messages) ? value.messages : [];
      for (const rawMsg of messages) {
        const msg = asRecord(rawMsg);
        if (!msg) continue;
        const from = str(msg.from);
        if (!from) continue;

        const { body, contentType } = bodyForMessageType(msg);
        if (!body) continue;

        const profile = contactByName.get(from);
        const tsRaw = str(msg.timestamp);
        const ts = tsRaw ? Number.parseInt(tsRaw, 10) : NaN;

        out.push({
          channel: "whatsapp",
          channelThreadId: from,
          channelMessageId: str(msg.id),
          body,
          contentType,
          contactName: profile?.name ?? null,
          phone: normalizePhone(from),
          contactAvatarUrl: profile?.avatar ?? null,
          sentAtMs: Number.isFinite(ts) ? ts * 1000 : null,
          payload: msg,
        });
      }
    }
  }
  return out;
}

/**
 * Parse a Meta webhook body (Messenger page, Instagram Messaging, or WhatsApp Cloud API)
 * into normalised inbound messages. Unknown shapes return [].
 */
export function parseMetaWebhook(payload: unknown): ParsedInboundMessage[] {
  const root = asRecord(payload);
  if (!root) return [];
  const object = str(root.object);

  if (object === "whatsapp_business_account") {
    return parseWhatsApp(root);
  }
  if (object === "page" || object === "instagram" || Array.isArray(root.entry)) {
    return parseFacebookInstagram(root);
  }
  return [];
}
