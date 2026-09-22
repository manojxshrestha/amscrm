import "server-only";
import path from "node:path";
import { ValidationError } from "@/lib/errors";
import { env } from "@/lib/env";

/**
 * Server-side file validation. Never trusts client MIME type or extension alone:
 * content is sniffed via magic bytes and must be on the allowlist (AGENTS §19/§28).
 */

const ALLOWED_MIME = new Set([
  "image/png",
  "image/jpeg",
  "image/gif",
  "image/webp",
  "application/pdf",
  "text/plain",
  "text/csv",
  "application/zip",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation",
]);

const EXT_TO_MIME: Record<string, string> = {
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  gif: "image/gif",
  webp: "image/webp",
  pdf: "application/pdf",
  txt: "text/plain",
  csv: "text/csv",
  zip: "application/zip",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
};

const ZIP_FAMILY = new Set([
  "application/zip",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation",
]);

function startsWithBytes(data: Uint8Array, bytes: number[], offset = 0): boolean {
  if (data.length < offset + bytes.length) return false;
  for (let i = 0; i < bytes.length; i++) {
    if (data[offset + i] !== bytes[i]) return false;
  }
  return true;
}

/** Detect MIME from content magic bytes. Returns null when unrecognized. */
export function sniffMime(data: Uint8Array): string | null {
  if (startsWithBytes(data, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) {
    return "image/png";
  }
  if (startsWithBytes(data, [0xff, 0xd8, 0xff])) {
    return "image/jpeg";
  }
  if (startsWithBytes(data, [0x47, 0x49, 0x46, 0x38])) {
    return "image/gif";
  }
  if (
    startsWithBytes(data, [0x52, 0x49, 0x46, 0x46]) &&
    startsWithBytes(data, [0x57, 0x45, 0x42, 0x50], 8)
  ) {
    return "image/webp";
  }
  if (startsWithBytes(data, [0x25, 0x50, 0x44, 0x46])) {
    return "application/pdf";
  }
  if (
    startsWithBytes(data, [0x50, 0x4b, 0x03, 0x04]) ||
    startsWithBytes(data, [0x50, 0x4b, 0x05, 0x06]) ||
    startsWithBytes(data, [0x50, 0x4b, 0x07, 0x08])
  ) {
    return "application/zip";
  }
  // Text: no NUL bytes in the first 800 bytes and valid UTF-8
  const probe = data.subarray(0, Math.min(data.length, 800));
  if (!probe.includes(0)) {
    try {
      new TextDecoder("utf-8", { fatal: true }).decode(probe);
      return "text/plain";
    } catch {
      return null;
    }
  }
  return null;
}

export function extensionForMime(mime: string): string | null {
  const entry = Object.entries(EXT_TO_MIME).find(([, m]) => m === mime);
  return entry?.[0] ?? null;
}

/** Strip path components and dangerous characters from a client filename. */
export function sanitizeFileName(raw: string): string {
  // Handle both POSIX and Windows separators regardless of host OS
  const base = raw.split(/[\\/]/).pop() ?? "";
  let cleaned = "";
  for (const ch of base) {
    const code = ch.charCodeAt(0);
    if (code < 32 || code === 127) continue;
    cleaned += /[a-zA-Z0-9._ -]/.test(ch) ? ch : "_";
  }
  const collapsed = cleaned.replace(/\s+/g, " ").trim().slice(0, 200);
  if (!collapsed || collapsed === "." || collapsed === "..") {
    return "file";
  }
  return collapsed;
}

export type ValidatedFile = {
  fileName: string;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  data: Uint8Array;
  extension: string;
};

/**
 * Validate an uploaded file: size cap, extension allowlist, content sniff.
 * Client-declared MIME is ignored for trust decisions.
 */
export function validateUpload(rawName: string, data: Uint8Array): ValidatedFile {
  if (data.length === 0) {
    throw new ValidationError("File is empty");
  }
  if (data.length > env.FILE_MAX_BYTES) {
    const maxMb = Math.round(env.FILE_MAX_BYTES / (1024 * 1024));
    throw new ValidationError(`File exceeds the ${maxMb}MB size limit`);
  }

  const originalName = sanitizeFileName(rawName);
  const ext = path.extname(originalName).slice(1).toLowerCase();
  const extMime = EXT_TO_MIME[ext];
  if (!extMime) {
    throw new ValidationError("File type not allowed");
  }

  const sniffed = sniffMime(data);
  if (!sniffed || !ALLOWED_MIME.has(sniffed)) {
    throw new ValidationError("File content does not match an allowed type");
  }

  const compatible =
    extMime === sniffed ||
    (ZIP_FAMILY.has(extMime) && sniffed === "application/zip") ||
    (extMime === "text/csv" && sniffed === "text/plain");
  if (!compatible) {
    throw new ValidationError("File extension does not match file content");
  }

  return {
    fileName: originalName,
    originalName,
    mimeType: extMime,
    sizeBytes: data.length,
    data,
    extension: ext || extensionForMime(extMime) || "bin",
  };
}
