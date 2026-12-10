import { prisma } from "@/lib/db"
import { decryptIntegrationSecret, getIntegrationConfig } from "@/lib/integrations"
import { MaxApiError, sendMaxText } from "@/lib/max-bot"
import { renderOrderMessage, sendTelegramText, TelegramApiError, TelegramTransportError } from "@/lib/telegram"
import type { Prisma } from "@prisma/client"
import { logAppEvent } from "@/lib/app-logger"

export async function orderRecipients(tx: Prisma.TransactionClient) {
  const config = await tx.integrationSettings.findUnique({ where: { id: "default" } })
  const jobs: { channel: string; target: string; label: string; botId?: string }[] = []
  const hasStoredToken = config?.telegramBotTokenEncrypted !== null && config?.telegramBotTokenEncrypted !== undefined
  const token = hasStoredToken
    ? decryptIntegrationSecret(config?.telegramBotTokenEncrypted)?.trim() || null
    : process.env.TELEGRAM_BOT_TOKEN?.trim() || null
  const hasStoredChat = config?.telegramChatId !== null && config?.telegramChatId !== undefined
  const chat = hasStoredChat ? config?.telegramChatId?.trim() || null : process.env.TELEGRAM_CHAT_ID?.trim() || null
  if ((config?.telegramOrderNotificationsEnabled ?? true) && token && chat) {
    jobs.push({ channel: "Telegram", target: chat, label: chat })
  }
  if (config?.maxEnabled && config.maxBotId) {
    const groups = await tx.maxRecipient.findMany({ where: { botId: config.maxBotId, selected: true, available: true } })
    jobs.push(...groups.map(group => ({ channel: "MAX", target: group.chatId, label: group.title, botId: group.botId })))
  }
  return jobs
}

const DELIVERY_LEASE_MS = 120_000
const MAX_DELIVERY_ATTEMPTS = 10
const MAX_DELIVERY_AGE_MS = 24 * 60 * 60 * 1000

async function deliver(id: string) {
  const leaseExpiresAt = Date.now() + DELIVERY_LEASE_MS
  const claimed = await prisma.notificationDelivery.updateMany({
    where: { id, status: "pending", nextAttempt: { lte: new Date() } },
    data: { status: "sending", attempts: { increment: 1 }, nextAttempt: new Date(leaseExpiresAt) },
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
      if (!config.telegramOrderNotificationsEnabled || !config.telegramBotToken || config.telegramChatId !== job.target ||
          (config.telegramTransport === "CLOUDFLARE_WORKER" && !config.telegramWorkers.some(w => w.enabled && w.secret))) {
        throw new Error("Telegram отключён или не настроены токен, получатель либо транспорт")
      }
      sending = true
      messageId = await sendTelegramText(text, job.target)
    } else {
      const current = await prisma.integrationSettings.findUnique({ where: { id: "default" } })
      const recipient = await prisma.maxRecipient.findFirst({ where: { chatId: job.target, botId: job.botId ?? "", selected: true, available: true } })
      const token = decryptIntegrationSecret(current?.maxTokenEncrypted)
      if (!current?.maxEnabled || !token || !recipient || current.maxBotId !== job.botId) throw new Error("Получатель MAX отключён")
      sending = true
      messageId = await sendMaxText(token, job.target, text, leaseExpiresAt)
    }
    await prisma.notificationDelivery.updateMany({ where, data: { status: "sent", messageId, error: null } })
  } catch (error) {
    const status = error instanceof MaxApiError ? error.status : error instanceof TelegramApiError ? error.telegramStatusCode : 0
    const networkCode = error instanceof TelegramTransportError ? error.errorType : (error as { cause?: { code?: string } })?.cause?.code
    const retryableError = status === 429 || ["ENOTFOUND", "EAI_AGAIN", "ECONNREFUSED", "ENETUNREACH", "EHOSTUNREACH", "UND_ERR_CONNECT_TIMEOUT", "WORKERS_UNAVAILABLE"].includes(networkCode ?? "")
    const withinRetryBudget = job.attempts < MAX_DELIVERY_ATTEMPTS && Date.now() - job.order.createdAt.getTime() < MAX_DELIVERY_AGE_MS
    const retryable = retryableError && withinRetryBudget
    const delay = Math.max(Math.min(3600, 5 * 2 ** Math.min(job.attempts, 10)), error instanceof MaxApiError || error instanceof TelegramApiError ? error.retryAfter ?? 0 : 0)
    const result = retryable ? "pending" : sending && !retryableError && (!status || status >= 500) ? "unknown" : "failed"
    const errorMessage = error instanceof Error ? error.message : "Неизвестная ошибка отправки"
    const baseErrorText = status ? errorMessage : networkCode || errorMessage
    const errorText = (retryableError && !withinRetryBudget ? `Исчерпан лимит повторов (${job.attempts}): ${baseErrorText}` : baseErrorText).slice(0, 500)
    await prisma.notificationDelivery.updateMany({ where, data: { status: result, error: errorText, nextAttempt: new Date(Date.now() + delay * 1000) } })
    if (job.channel === "MAX" && [403, 404].includes(status) && job.botId) {
      await prisma.maxRecipient.updateMany({ where: { botId: job.botId, chatId: job.target }, data: { selected: false, available: false } })
    }
  }
}

export async function dispatchNotifications(orderId?: string) {
  const stale = await prisma.notificationDelivery.updateMany({
    where: { ...(orderId ? { orderId } : {}), status: "sending", nextAttempt: { lt: new Date() } },
    data: { status: "unknown", error: "Отправка прервана или не подтвердилась. Проверьте чат перед повтором." },
  })
  if (stale.count) {
    await logAppEvent({
      level: "WARN",
      category: "notifications",
      event: "notification.stale_delivery",
      message: "A notification delivery remained in sending state past its safety timeout.",
      metadata: { count: stale.count },
    })
  }

  // Process in small concurrent batches. The persistent worker drains further batches.
  const maxJobsPerRun = 64
  let processed = 0
  while (processed < maxJobsPerRun) {
    const jobs = await prisma.notificationDelivery.findMany({
      where: { ...(orderId ? { orderId } : {}), status: "pending", nextAttempt: { lte: new Date() } },
      orderBy: [{ nextAttempt: "asc" }, { id: "asc" }],
      take: Math.min(8, maxJobsPerRun - processed),
      select: { id: true },
    })
    if (!jobs.length) break

    const results = await Promise.allSettled(jobs.map(job => deliver(job.id)))
    processed += jobs.length
    const rejected = results.filter(result => result.status === "rejected").length
    if (rejected) {
      await logAppEvent({
        level: "ERROR",
        category: "notifications",
        event: "notification.dispatch_batch_failed",
        message: "Some notification delivery jobs could not be processed because of an internal error.",
        metadata: { batchSize: jobs.length, rejectedCount: rejected },
      })
      break
    }
  }
}
