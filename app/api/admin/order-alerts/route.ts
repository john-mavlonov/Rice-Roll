import { requireAdmin } from "@/lib/admin-auth"
import { prisma } from "@/lib/db"

export const dynamic = "force-dynamic"

const POLL_INTERVAL_MS = 2_000
const STREAM_MAX_LIFETIME_MS = 60_000
const MAX_PENDING_ALERTS = 50

function waitWithSignal(ms: number, signal: AbortSignal) {
  if (signal.aborted) return Promise.resolve()
  return new Promise<void>(resolve => {
    const onAbort = () => {
      clearTimeout(timer)
      resolve()
    }
    const timer = setTimeout(() => {
      signal.removeEventListener("abort", onAbort)
      resolve()
    }, ms)
    signal.addEventListener("abort", onAbort, { once: true })
  })
}

export async function GET(request: Request) {
  try { await requireAdmin() } catch { return new Response(null, { status: 401 }) }
  const supplied = request.headers.get("last-event-id") || new URL(request.url).searchParams.get("since")
  let cursor = supplied ? Number(supplied) : Date.now()
  if (!Number.isSafeInteger(cursor) || cursor <= 0 || cursor > Date.now()) return new Response(null, { status: 400 })

  const encoder = new TextEncoder()
  let cancelled = false
  let previous = ""
  const started = Date.now()
  const stream = new ReadableStream({
    async pull(controller) {
      if (previous) await waitWithSignal(POLL_INTERVAL_MS, request.signal)
      if (cancelled || request.signal.aborted || Date.now() - started > STREAM_MAX_LIFETIME_MS) {
        if (!cancelled) {
          cancelled = true
          try { controller.close() } catch { /* Поток уже закрыт. */ }
        }
        return
      }

      let orders: Array<{ id: string; orderNumber: string }>
      try {
        orders = await prisma.order.findMany({
          where: { acceptedAt: null, createdAt: { gte: new Date(cursor) } },
          orderBy: [{ createdAt: "asc" }, { id: "asc" }],
          take: MAX_PENDING_ALERTS,
          select: { id: true, orderNumber: true },
        })
      } catch {
        if (cancelled || request.signal.aborted) return
        try { controller.enqueue(encoder.encode(": heartbeat\n\n")) } catch { cancelled = true }
        return
      }

      if (cancelled || request.signal.aborted) return
      if (!orders.length) cursor = Date.now()

      const snapshot = JSON.stringify({ since: cursor, orders })
      const payload = snapshot === previous
        ? ": heartbeat\n\n"
        : `retry: 1000\nid: ${cursor}\ndata: ${snapshot}\n\n`
      try {
        controller.enqueue(encoder.encode(payload))
        previous = snapshot
      } catch {
        cancelled = true
      }
    },
    cancel() { cancelled = true },
  })
  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-store, no-transform",
      "X-Accel-Buffering": "no",
    },
  })
}
