import { createHash, timingSafeEqual } from "node:crypto"
import { prisma } from "@/lib/db"
import { decryptIntegrationSecret } from "@/lib/integrations"
import { parseMaxJson } from "@/lib/max-bot"
import { applyMaxEvent } from "@/lib/max-events"

export async function POST(request: Request, context: { params: Promise<{ botId: string }> }) {
  const secret = process.env.MAX_WEBHOOK_SECRET
  const presented = request.headers.get("X-Max-Bot-Api-Secret")
  const digest = (value: string) => createHash("sha256").update(value).digest()
  if (!secret || !presented || !timingSafeEqual(digest(secret), digest(presented))) return new Response(null, { status: 403 })
  const { botId } = await context.params
  const settings = await prisma.integrationSettings.findUnique({ where: { id: "default" } })
  if (!settings || settings.maxBotId !== botId) return new Response(null, { status: 404 })
  const token = decryptIntegrationSecret(settings.maxTokenEncrypted)
  if (!token) return new Response(null, { status: 503 })
  let event
  try { event = parseMaxJson(await request.text()) }
  catch { return new Response(null, { status: 400 }) }
  await applyMaxEvent(token, botId, event)
  return Response.json({ ok: true })
}
