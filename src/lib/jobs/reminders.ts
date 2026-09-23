import "server-only";

import { prisma } from "@/lib/prisma";
import { notify } from "@/lib/notifications/service";
import { logger } from "@/lib/logger";
import { QUOTE_STATUSES } from "@/lib/quotations/constants";

export type ReminderJobResult = {
  dueFollowUps: number;
  overdueFollowUps: number;
  expiringQuotes: number;
  skipped: number;
  ranAt: string;
};

/** Open quote statuses that can still expire (sent/viewed/negotiation — not draft/final). */
const EXPIRABLE_QUOTE_STATUSES = QUOTE_STATUSES.filter(
  (s) => s === "sent" || s === "viewed" || s === "negotiation",
);

/** Quote expiry window: notify when validUntil is within this many hours (or already past while still open). */
const QUOTE_EXPIRY_WINDOW_HOURS = 48;

async function alreadyNotified(
  userId: string,
  type: string,
  entityId: string,
): Promise<boolean> {
  const existing = await prisma.notification.findFirst({
    where: { userId, type, entityId },
    select: { id: true },
  });
  return !!existing;
}

/**
 * Emit follow-up due/overdue and quote-expiring notifications.
 * Idempotent: skips when a notification for (userId, type, entityId) already exists.
 * Safe to re-run on every schedule tick.
 */
export async function runReminderJobs(now = new Date()): Promise<ReminderJobResult> {
  const result: ReminderJobResult = {
    dueFollowUps: 0,
    overdueFollowUps: 0,
    expiringQuotes: 0,
    skipped: 0,
    ranAt: now.toISOString(),
  };

  try {
    const startOfDay = new Date(now);
    startOfDay.setHours(0, 0, 0, 0);
    const endOfDay = new Date(now);
    endOfDay.setHours(23, 59, 59, 999);

    const dueFollowUps = await prisma.followUp.findMany({
      where: {
        status: "pending",
        dueDate: { gte: startOfDay, lte: endOfDay },
        assignedToId: { not: null },
      },
      select: {
        id: true,
        title: true,
        dueDate: true,
        assignedToId: true,
        leadId: true,
        lead: { select: { id: true, title: true } },
      },
      take: 200,
    });

    for (const fu of dueFollowUps) {
      if (!fu.assignedToId) continue;
      if (await alreadyNotified(fu.assignedToId, "lead.follow_up_due", fu.id)) {
        result.skipped += 1;
        continue;
      }
      await notify({
        userId: fu.assignedToId,
        type: "lead.follow_up_due",
        title: `Follow-up due today: ${fu.title}`,
        body: fu.lead ? `Lead: ${fu.lead.title}` : undefined,
        link: fu.leadId ? `/leads/${fu.leadId}` : undefined,
        entityType: "follow_up",
        entityId: fu.id,
      });
      result.dueFollowUps += 1;
    }

    const overdueFollowUps = await prisma.followUp.findMany({
      where: {
        status: "pending",
        dueDate: { lt: startOfDay },
        assignedToId: { not: null },
      },
      select: {
        id: true,
        title: true,
        dueDate: true,
        assignedToId: true,
        leadId: true,
        lead: { select: { id: true, title: true } },
      },
      take: 200,
    });

    for (const fu of overdueFollowUps) {
      if (!fu.assignedToId) continue;
      if (
        await alreadyNotified(fu.assignedToId, "lead.follow_up_overdue", fu.id)
      ) {
        result.skipped += 1;
        continue;
      }
      await notify({
        userId: fu.assignedToId,
        type: "lead.follow_up_overdue",
        title: `Follow-up overdue: ${fu.title}`,
        body: `Was due ${fu.dueDate.toISOString().slice(0, 10)}${
          fu.lead ? ` · Lead: ${fu.lead.title}` : ""
        }`,
        link: fu.leadId ? `/leads/${fu.leadId}` : undefined,
        entityType: "follow_up",
        entityId: fu.id,
      });
      result.overdueFollowUps += 1;
    }

    const windowEnd = new Date(now.getTime() + QUOTE_EXPIRY_WINDOW_HOURS * 60 * 60 * 1000);
    const expiringQuotes = await prisma.quote.findMany({
      where: {
        deletedAt: null,
        archivedAt: null,
        status: { in: EXPIRABLE_QUOTE_STATUSES },
        validUntil: { not: null, lte: windowEnd },
        assignedToId: { not: null },
      },
      select: {
        id: true,
        quoteNumber: true,
        validUntil: true,
        assignedToId: true,
      },
      take: 200,
    });

    for (const quote of expiringQuotes) {
      if (!quote.assignedToId || !quote.validUntil) continue;
      if (
        await alreadyNotified(quote.assignedToId, "quote.expiring", quote.id)
      ) {
        result.skipped += 1;
        continue;
      }
      const past = quote.validUntil.getTime() < now.getTime();
      await notify({
        userId: quote.assignedToId,
        type: "quote.expiring",
        title: past
          ? `Quotation past validity: ${quote.quoteNumber}`
          : `Quotation expiring soon: ${quote.quoteNumber}`,
        body: `Valid until ${quote.validUntil.toISOString().slice(0, 10)}`,
        link: `/quotations/${quote.id}`,
        entityType: "quote",
        entityId: quote.id,
      });
      result.expiringQuotes += 1;
    }

    logger.info(
      {
        dueFollowUps: result.dueFollowUps,
        overdueFollowUps: result.overdueFollowUps,
        expiringQuotes: result.expiringQuotes,
        skipped: result.skipped,
      },
      "reminder_jobs_complete",
    );
  } catch (error) {
    logger.error({ err: error }, "reminder_jobs_failed");
    throw error;
  }

  return result;
}
