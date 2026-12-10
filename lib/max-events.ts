import { prisma } from "@/lib/db"
import { maxRequest } from "@/lib/max-bot"

type MembershipEvent = { update_type: string; timestamp: number; chat_id: string; is_channel?: boolean }

export async function applyMaxEvent(token: string, botId: string, event: MembershipEvent) {
  if (!event || !["bot_added", "bot_removed"].includes(event.update_type) || event.is_channel ||
      !/^-?\d+$/.test(event.chat_id) || !Number.isSafeInteger(event.timestamp)) return false
  const chatId = event.chat_id
  const lastEvent = BigInt(event.timestamp)
  const available = event.update_type === "bot_added"
  let title = chatId
  if (available) {
    const chat = await maxRequest<{ title?: string; type: string }>(token, `/chats/${chatId}`)
    if (chat.type !== "chat") return false
    title = chat.title || chatId
  }
  return prisma.$transaction(async tx => {
    const where = { botId_chatId: { botId, chatId } }
    const current = await tx.maxRecipient.findUnique({ where })
    if (current && current.lastEvent >= lastEvent) return false
    await tx.maxRecipient.upsert({ where, create: { botId, chatId, title, available, lastEvent }, update: {
      lastEvent, available, ...(available ? { title } : { selected: false }),
    } })
    return available
  })
}
