/**
 * Next.js instrumentation: start the reminder job interval once per Node process.
 * External cron can also POST /api/jobs/reminders with CRON_SECRET.
 */
const REMINDER_INTERVAL_MS = 15 * 60 * 1000; // 15 minutes

export async function register(): Promise<void> {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  // Avoid stacking timers under Next's multi-worker/dev reload.
  if ((globalThis as { __reminderTimer?: NodeJS.Timeout }).__reminderTimer) return;

  // Lazy import so non-node runtimes never pull server-only modules.
  const { runReminderJobs } = await import("@/lib/jobs/reminders");

  const tick = async () => {
    try {
      await runReminderJobs();
    } catch (error) {
      console.error("reminder_job_tick_failed", error);
    }
  };

  const timer = setInterval(tick, REMINDER_INTERVAL_MS);
  timer.unref?.();
  (globalThis as { __reminderTimer?: NodeJS.Timeout }).__reminderTimer = timer;
}
