import "server-only";
import { createHash, randomUUID } from "node:crypto";
import { mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { env } from "@/lib/env";
import { ValidationError } from "@/lib/errors";

/**
 * Pluggable object storage. Local disk now; S3/MinIO driver can implement
 * the same interface later without touching callers (AGENTS §19).
 */
export interface StorageDriver {
  put(key: string, data: Uint8Array): Promise<void>;
  get(key: string): Promise<Uint8Array>;
  remove(key: string): Promise<void>;
}

/** Storage keys are server-generated: {entityType}/{entityId}/{uuid}.{ext} */
const KEY_PATTERN = /^[a-z0-9_-]+\/[a-z0-9_-]+\/[a-z0-9_-]+\.[a-z0-9]+$/;

export function assertValidStorageKey(key: string): void {
  if (!KEY_PATTERN.test(key)) {
    throw new ValidationError("Invalid storage key");
  }
}

export function buildStorageKey(
  entityType: string,
  entityId: string,
  ext: string,
): string {
  const safeEntity = entityType.replace(/[^a-z0-9_-]/gi, "").toLowerCase();
  const safeId = entityId.replace(/[^a-z0-9_-]/gi, "").toLowerCase();
  const safeExt = ext.replace(/[^a-z0-9]/gi, "").toLowerCase() || "bin";
  if (!safeEntity || !safeId) {
    throw new ValidationError("Invalid entity reference for storage");
  }
  return `${safeEntity}/${safeId}/${randomUUID()}.${safeExt}`;
}

function resolveKeyPath(key: string): string {
  assertValidStorageKey(key);
  // Storage root is runtime-configured (FILE_STORAGE_DIR); opt out of bundler fs tracing.
  const root = path.resolve(/* turbopackIgnore: true */ process.cwd(), env.FILE_STORAGE_DIR);
  const full = path.resolve(/* turbopackIgnore: true */ root, key);
  // Path-traversal guard: resolved path must stay under root
  if (full !== root && !full.startsWith(root + path.sep)) {
    throw new ValidationError("Invalid storage key");
  }
  return full;
}

export function sha256Hex(data: Uint8Array): string {
  return createHash("sha256").update(data).digest("hex");
}

class LocalStorageDriver implements StorageDriver {
  async put(key: string, data: Uint8Array): Promise<void> {
    const full = resolveKeyPath(key);
    await mkdir(path.dirname(full), { recursive: true });
    await writeFile(full, data);
  }

  async get(key: string): Promise<Uint8Array> {
    const full = resolveKeyPath(key);
    return new Uint8Array(await readFile(full));
  }

  async remove(key: string): Promise<void> {
    const full = resolveKeyPath(key);
    try {
      await unlink(full);
    } catch {
      // already gone — remove is best-effort
    }
  }
}

let driver: StorageDriver | null = null;

export function getStorageDriver(): StorageDriver {
  if (env.FILE_STORAGE_DRIVER === "s3") {
    // Reserved for a future S3/MinIO driver; fall back to local until then.
    // Intentional: interface is ready, implementation is a later phase.
  }
  if (!driver) {
    driver = new LocalStorageDriver();
  }
  return driver;
}
