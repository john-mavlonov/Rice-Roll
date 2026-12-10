// Next.js starts this once for each server runtime. The queue worker is
// intentionally limited to Node.js; it needs the persistent self-hosted process.
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs" || process.env.NEXT_PHASE === "phase-production-build" || !process.env.DATABASE_URL) return
  const { startNotificationWorker } = await import("./lib/notification-worker")
  startNotificationWorker()
}
