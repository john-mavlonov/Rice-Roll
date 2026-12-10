import { dispatchNotifications } from "@/lib/order-notifications"
import { logAppEvent } from "@/lib/app-logger"

const workerState = globalThis as typeof globalThis & { __riceRollNotificationWorkerStarted?: boolean }
const POLL_INTERVAL_MS = 15_000
const START_DELAY_MS = 5_000

// Runs only inside the persistent Node.js server process. Database claims keep
// multiple app instances from sending the same notification concurrently.
export function startNotificationWorker() {
  if (workerState.__riceRollNotificationWorkerStarted) return
  workerState.__riceRollNotificationWorkerStarted = true

  const schedule = (callback: () => void, delay: number) => {
    const timer = setTimeout(callback, delay)
    timer.unref?.()
  }

  const run = async () => {
    try {
      await dispatchNotifications()
    } catch (error) {
      try {
        await logAppEvent({
          level: "ERROR",
          category: "notifications",
          event: "notification.worker_failed",
          message: "The background notification queue worker failed.",
          metadata: { errorType: error instanceof Error ? error.name : "UnknownError" },
        })
      } catch {
        // A logging failure must not stop the queue worker.
      }
    } finally {
      schedule(() => { void run() }, POLL_INTERVAL_MS)
    }
  }

  schedule(() => { void run() }, START_DELAY_MS)
}
