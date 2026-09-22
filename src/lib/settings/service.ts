import "server-only";

import { Prisma } from "@prisma/client";

import { prisma } from "@/lib/prisma";
import { recordAudit, type AuditActor } from "@/lib/audit/service";
import { ValidationError } from "@/lib/errors";

export type SettingRecord = {
  key: string;
  value: unknown;
  description: string | null;
  updatedAt: Date;
};

export async function listSettings(): Promise<SettingRecord[]> {
  const rows = await prisma.systemSetting.findMany({ orderBy: { key: "asc" } });
  return rows.map((row) => ({
    key: row.key,
    value: row.value,
    description: row.description,
    updatedAt: row.updatedAt,
  }));
}

export async function getSetting(key: string): Promise<unknown> {
  const row = await prisma.systemSetting.findUnique({ where: { key } });
  return row?.value ?? null;
}

const KEY_PATTERN = /^[a-z0-9_.]{1,64}$/;

export async function upsertSetting(
  input: { key: string; value: unknown; description?: string | null },
  actor: AuditActor,
): Promise<SettingRecord> {
  const key = input.key.trim();
  if (!KEY_PATTERN.test(key)) {
    throw new ValidationError("Setting key must be 1–64 chars: a–z, 0–9, _ or .");
  }
  if (input.value === undefined) {
    throw new ValidationError("Setting value is required");
  }

  const before = await prisma.systemSetting.findUnique({ where: { key } });
  const row = await prisma.systemSetting.upsert({
    where: { key },
    create: {
      key,
      value: toJson(input.value),
      description: input.description ?? null,
    },
    update: {
      value: toJson(input.value),
      ...(input.description !== undefined ? { description: input.description } : {}),
    },
  });

  await recordAudit({
    ...actor,
    action: "settings.upsert",
    entityType: "SystemSetting",
    entityId: key,
    before: before ? { value: before.value, description: before.description } : undefined,
    after: { value: row.value, description: row.description },
  });

  return {
    key: row.key,
    value: row.value,
    description: row.description,
    updatedAt: row.updatedAt,
  };
}

function toJson(value: unknown): Prisma.InputJsonValue | typeof Prisma.JsonNull {
  if (value === null) return Prisma.JsonNull;
  if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
    return value;
  }
  if (typeof value === "object") return value as Prisma.InputJsonValue;
  throw new ValidationError("Setting value must be a string, number, boolean, object or null");
}
