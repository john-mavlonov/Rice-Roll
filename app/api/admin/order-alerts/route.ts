import { requireAdmin } from "@/lib/admin-auth"
import { prisma } from "@/lib/db"

export const dynamic = "force-dynamic"

export async function GET(request: Request) {
  try { await requireAdmin() } catch { return new Response(null, { status: 401 }) }
  const supplied = request.headers.get("last-event-id") || new URL(request.url).searchParams.get("since")
  const since = supplied ? Number(supplied) : Date.now()
  if (!Number.isSafeInteger(since) || since <= 0 || since > Date.now()) return new Response(null, { status: 400 })

  const encoder = new TextEncoder()
  let cancelled = false
  let previous = ""
  const started = Date.now()
  const stream = new ReadableStream({
    async pull(controller) {
      if (previous) await new Promise(resolve => setTimeout(resolve, 2000))
      if (cancelled || request.signal.aborted || Date.now() - started > 60_000) {
        if (!cancelled) controller.close()
        return
      }
      const orders = await prisma.order.findMany({
        where: { acceptedAt: null, createdAt: { gte: new Date(since) } },
        orderBy: [{ createdAt: "asc" }, { id: "asc" }],
        select: { id: true, orderNumber: true },
      })
      if (cancelled) return
      const snapshot = JSON.stringify({ since, orders })
      controller.enqueue(encoder.encode(snapshot === previous ? ": heartbeat\n\n" : `retry: 1000\nid: ${since}\ndata: ${snapshot}\n\n`))
      previous = snapshot
    },
    cancel() { cancelled = true },
  })
  return new Response(stream, { headers: {
    "Content-Type": "text/event-stream", "Cache-Control": "no-store, no-transform", "X-Accel-Buffering": "no",
  } })
}
