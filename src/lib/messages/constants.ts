export const MESSAGE_CHANNELS = ["facebook", "whatsapp", "instagram"] as const;
export type MessageChannel = (typeof MESSAGE_CHANNELS)[number];

export const CONVERSATION_STATUSES = ["open", "closed", "archived"] as const;
export type ConversationStatus = (typeof CONVERSATION_STATUSES)[number];

export const MESSAGE_DIRECTIONS = ["inbound", "outbound"] as const;
export type MessageDirection = (typeof MESSAGE_DIRECTIONS)[number];

export const MESSAGE_CONTENT_TYPES = ["text", "image", "file", "other"] as const;
export type MessageContentType = (typeof MESSAGE_CONTENT_TYPES)[number];

export const CHANNEL_LABELS: Record<MessageChannel, string> = {
  facebook: "Facebook",
  whatsapp: "WhatsApp",
  instagram: "Instagram",
};

export const CONVERSATION_STATUS_LABELS: Record<ConversationStatus, string> = {
  open: "Open",
  closed: "Closed",
  archived: "Archived",
};

export function isMessageChannel(value: string): value is MessageChannel {
  return (MESSAGE_CHANNELS as readonly string[]).includes(value);
}

export function isConversationStatus(value: string): value is ConversationStatus {
  return (CONVERSATION_STATUSES as readonly string[]).includes(value);
}
