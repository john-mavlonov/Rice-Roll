export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs" || process.env.NEXT_PHASE === "phase-production-build" || !process.env.DATABASE_URL) return
  const { dispatchNotifications } = await import("./lib/order-notifications")
  let running = false
  async function recover() {
    if (running) return
    running = true
    try { await dispatchNotifications() }
    catch { console.error("Не удалось обработать очередь уведомлений") }
    finally { running = false }
  }
  setInterval(recover, 5000).unref()
  void recover()
}
