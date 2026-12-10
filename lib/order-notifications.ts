import { prisma } from "@/lib/db"
import { decryptIntegrationSecret, getIntegrationConfig } from "@/lib/integrations"
import { MaxApiError, sendMaxText } from "@/lib/max-bot"
import { renderOrderMessage, sendTelegramText, TelegramApiError, TelegramTransportError } from "@/lib/telegram"
import type { Prisma } from "@prisma/client"

export async function orderRecipients(tx: Prisma.TransactionClient) {
  const config = await tx.integrationSettings.findUnique({ where: { id: "default" } })
  const jobs: { channel: string; target: string; label: string; botId?: string }[] = []
  const chat = config?.telegramChatId ?? process.env.TELEGRAM_CHAT_ID
  if ((config?.telegramOrderNotificationsEnabled ?? true) && chat &&
      (config?.telegramBotTokenEncrypted || process.env.TELEGRAM_BOT_TOKEN)) {
    jobs.push({ channel: "Telegram", target: chat, label: chat })
  }
  if (config?.maxEnabled && config.maxBotId) {
    const groups = await tx.maxRecipient.findMany({ where: { botId: config.maxBotId, selected: true, available: true } })
    jobs.push(...groups.map(group => ({ channel: "MAX", target: group.chatId, label: group.title, botId: group.botId })))
  }
  return jobs
}

async function deliver(id: string) {
  const claimed = await prisma.notificationDelivery.updateMany({
    where: { id, status: "pending", nextAttempt: { lte: new Date() } },
    data: { status: "sending", attempts: { increment: 1 }, nextAttempt: new Date(Date.now() + 120000) },
  })
  if (!claimed.count) return
  const job = await prisma.notificationDelivery.findUniqueOrThrow({ where: { id }, include: { order: { include: { items: { orderBy: { productName: "asc" } } } } } })
  const where = { id, attempts: job.attempts, status: "sending" }
  let sending = false
  try {
    const [config, store] = await Promise.all([getIntegrationConfig(), prisma.storeSettings.findFirst({ select: { timeZone: true } })])
    const text = renderOrderMessage(job.order, config.telegramOrderTemplate, store?.timeZone ?? "Asia/Novosibirsk")
    let messageId: string | null
    if (job.channel === "Telegram") {
      if (!config.telegramOrderNotificationsEnabled || config.telegramChatId !== job.target) throw new Error("Получатель Telegram отключён")
      sending = true
      messageId = await sendTelegramText(text, job.target)
    } else {
      const current = await prisma.integrationSettings.findUnique({ where: { id: "default" } })
      const recipient = await prisma.maxRecipient.findFirst({ where: { chatId: job.target, botId: job.botId ?? "", selected: true, available: true } })
      const token = decryptIntegrationSecret(current?.maxTokenEncrypted)
      if (!current?.maxEnabled || !token || !recipient || current.maxBotId !== job.botId) throw new Error("Получатель MAX отключён")
      sending = true
      messageId = await sendMaxText(token, job.target, text)
    }
    await prisma.notificationDelivery.updateMany({ where, data: { status: "sent", messageId, error: null } })
  } catch (error) {
    const status = error instanceof MaxApiError ? error.status : error instanceof TelegramApiError ? error.telegramStatusCode : 0
    const networkCode = error instanceof TelegramTransportError ? error.errorType : (error as { cause?: { code?: string } })?.cause?.code
    const retryable = status === 429 || ["ENOTFOUND", "EAI_AGAIN", "ECONNREFUSED", "UND_ERR_CONNECT_TIMEOUT"].includes(networkCode ?? "")
    const delay = Math.max(Math.min(3600, 5 * 2 ** Math.min(job.attempts, 10)), error instanceof MaxApiError || error instanceof TelegramApiError ? error.retryAfter ?? 0 : 0)
    const result = retryable ? "pending" : sending && (!status || status >= 500) ? "unknown" : "failed"
    await prisma.notificationDelivery.updateMany({ where, data: { status: result, error: status ? `HTTP ${status}` : networkCode ?? (sending ? "Ответ не подтверждён" : "Проверьте настройки получателя"), nextAttempt: new Date(Date.now() + delay * 1000) } })
    if (job.channel === "MAX" && [403, 404].includes(status) && job.botId) {
      await prisma.maxRecipient.updateMany({ where: { botId: job.botId, chatId: job.target }, data: { selected: false, available: false } })
    }
  }
}

export async function dispatchNotifications(orderId?: string) {
  if (!orderId) await prisma.notificationDelivery.updateMany({ where: { status: "sending", nextAttempt: { lt: new Date() } }, data: { status: "unknown", error: "Отправка прервана, проверьте чат перед повтором" } })
  const jobs = await prisma.notificationDelivery.findMany({ where: { orderId, status: "pending", nextAttempt: { lte: new Date() } }, orderBy: { nextAttempt: "asc" }, take: 8, select: { id: true } })
  await Promise.all(jobs.map(job => deliver(job.id)))
}
