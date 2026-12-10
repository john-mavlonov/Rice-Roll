"use server"

import { requireAdmin } from "@/lib/admin-auth"
import { prisma } from "@/lib/db"
import { decryptIntegrationSecret, encryptIntegrationSecret, getIntegrationConfig } from "@/lib/integrations"
import { applyMaxEvent } from "@/lib/max-events"
import { maxRequest, sendMaxText } from "@/lib/max-bot"
import { getUnknownTelegramTemplateVariables, previewValues, renderTelegramOrderTemplate } from "@/lib/telegram-template"
import { redirect } from "next/navigation"
import { revalidatePath } from "next/cache"
import { getAdminPath } from "@/lib/admin-path"
import { dispatchNotifications } from "@/lib/order-notifications"

async function maxConnection() {
  const settings = await prisma.integrationSettings.findUnique({ where: { id: "default" } })
  const token = decryptIntegrationSecret(settings?.maxTokenEncrypted)
  if (!token || !settings?.maxBotId) throw new Error("Сначала подключите бота")
  return { token, botId: settings.maxBotId }
}

export async function connectMax(token: string) {
  await requireAdmin()
  const key = token.trim() || (await maxConnection()).token
  if (key.length > 1024) throw new Error("Некорректный токен")
  const bot = await maxRequest<{ user_id: string; name?: string; first_name?: string }>(key, "/me")
  if (!/^[0-9]+$/.test(bot.user_id)) throw new Error("MAX не вернул идентификатор бота")
  const credentials = { maxTokenEncrypted: encryptIntegrationSecret(key), maxBotId: bot.user_id }
  await prisma.$transaction(async tx => {
    const current = await tx.integrationSettings.findUnique({ where: { id: "default" } })
    if (current?.maxBotId !== bot.user_id) await tx.maxRecipient.updateMany({ where: { botId: bot.user_id }, data: { selected: false } })
    await tx.integrationSettings.upsert({ where: { id: "default" }, create: { id: "default", ...credentials },
      update: { ...credentials, ...(current?.maxBotId !== bot.user_id ? { maxEnabled: false } : {}) } })
  })
  revalidatePath(`${await getAdminPath()}/plugins/telegram`)
  return `Подключён бот: ${bot.name || bot.first_name || bot.user_id}`
}

export async function discoverMaxGroup() {
  await requireAdmin()
  const { token, botId } = await maxConnection()
  const started = Date.now()
  type Update = { update_type: string; timestamp: number; chat_id: string; is_channel?: boolean }
  let marker: string | null = null
  let added = 0
  do {
    const params = new URLSearchParams({ timeout: "8", types: "bot_added,bot_removed" })
    if (marker) params.set("marker", marker)
    const result: { updates: Update[]; marker?: string } = await maxRequest(token, "/updates?" + params)
    for (const event of result.updates) {
      // Also import queued membership events that arrived before discovery started.
      if (await applyMaxEvent(token, botId, event)) added++

    }
    marker = result.marker ?? null
    if (added) break
  } while (Date.now() - started < 40000)
  revalidatePath(`${await getAdminPath()}/plugins/telegram`)
  return added ? "Группа привязана. Проверьте тестовое сообщение." : "Группа не обнаружена. Запустите привязку и добавьте бота в группу."
}

export async function saveNotificationChannels(form: FormData) {
  await requireAdmin()
  const plugins = `${await getAdminPath()}/plugins`
  const telegramEnabled = form.has("telegram")
  const maxEnabled = form.has("max")
  if (telegramEnabled || maxEnabled) {
    const config = await getIntegrationConfig()
    const unknownVariables = getUnknownTelegramTemplateVariables(config.telegramOrderTemplate)
    if (unknownVariables.length) redirect(`${plugins}/telegram?tab=template&error=telegram-template`)
  }
  if (telegramEnabled) {
    const config = await getIntegrationConfig()
    const workerReady = config.telegramTransport !== "CLOUDFLARE_WORKER" || config.telegramWorkers.some(w => w.enabled && w.secret)
    if (!config.telegramBotToken || !config.telegramChatId || !workerReady) redirect(`${plugins}/telegram?tab=telegram&error=telegram-channel`)
  }
  if (maxEnabled) {
    const current = await prisma.integrationSettings.findUnique({ where: { id: "default" } })
    const token = decryptIntegrationSecret(current?.maxTokenEncrypted)
    const groups = current?.maxBotId ? await prisma.maxRecipient.count({ where: { botId: current.maxBotId, selected: true, available: true } }) : 0
    if (!current?.maxBotId || !token || !groups) redirect(`${plugins}/telegram?tab=max&error=max-channel`)
  }
  const data = { telegramOrderNotificationsEnabled: telegramEnabled, maxEnabled }
  await prisma.integrationSettings.upsert({ where: { id: "default" }, create: { id: "default", ...data }, update: data })
  revalidatePath(plugins)
  revalidatePath(`${plugins}/telegram`)
  const tab = form.get("tab")
  redirect(`${plugins}/telegram?saved=1&tab=${tab === "max" || tab === "template" ? tab : "telegram"}`)
}

export async function linkMaxChat(value: string) {
  await requireAdmin()
  const chatId = value.trim()
  if (!/^-?\d{1,20}$/.test(chatId)) throw new Error("Некорректный ID чата")
  const { token, botId } = await maxConnection()
  const chat = await maxRequest<{ type: string; title?: string }>(token, `/chats/${chatId}`)
  if (chat.type !== "chat") throw new Error("Нужна группа MAX")
  await maxRequest(token, `/chats/${chatId}/members/me`)
  const title = chat.title || chatId
  await prisma.maxRecipient.upsert({ where: { botId_chatId: { botId, chatId } },
    create: { botId, chatId, title, available: true, lastEvent: BigInt(Date.now()) },
    update: { title, available: true, lastEvent: BigInt(Date.now()) } })
  revalidatePath(`${await getAdminPath()}/plugins/telegram`)
  return `Группа в списке: ${title}`
}

export async function saveMaxRecipients(botId: string, ids: string[]) {
  await requireAdmin()
  await prisma.$transaction(async tx => {
    const current = await tx.integrationSettings.findUnique({ where: { id: "default" }, select: { maxBotId: true } })
    if (current?.maxBotId !== botId) throw new Error("Бот изменился. Обновите страницу.")
    await tx.maxRecipient.updateMany({ where: { botId }, data: { selected: false } })
    await tx.maxRecipient.updateMany({ where: { botId, id: { in: ids }, available: true }, data: { selected: true } })
  })
  revalidatePath(`${await getAdminPath()}/plugins/telegram`)
  return "Получатели сохранены"
}

export async function testMaxGroup(id: string) {
  await requireAdmin()
  const { token, botId } = await maxConnection()
  const group = await prisma.maxRecipient.findFirstOrThrow({ where: { id, botId, available: true } })
  const { telegramOrderTemplate } = await getIntegrationConfig()
  const unknown = getUnknownTelegramTemplateVariables(telegramOrderTemplate)
  if (unknown.length) throw new Error(`Неизвестные теги шаблона: ${unknown.map(name => `{${name}}`).join(", ")}`)
  await sendMaxText(token, group.chatId, renderTelegramOrderTemplate(telegramOrderTemplate, previewValues))
  return `Тестовый заказ отправлен: ${group.title}`
}

export async function retryDelivery(form: FormData) {
  await requireAdmin()
  const id = String(form.get("id"))
  const job = await prisma.notificationDelivery.findUniqueOrThrow({ where: { id } })
  await prisma.notificationDelivery.updateMany({ where: { id, status: { in: ["failed", "unknown"] } }, data: { status: "pending", nextAttempt: new Date(), error: null } })
  await dispatchNotifications(job.orderId)
  revalidatePath(`${await getAdminPath()}/orders`)
}

export async function subscribeMaxEvents() {
  await requireAdmin()
  const { token, botId } = await maxConnection()
  const secret = process.env.MAX_WEBHOOK_SECRET
  const url = new URL(`/api/max/events/${botId}`, process.env.NEXT_PUBLIC_SITE_URL)
  if (url.protocol !== "https:" || !secret || !/^[a-zA-Z0-9-]{16,256}$/.test(secret)) {
    throw new Error("Укажите публичный HTTPS-адрес сайта и секрет вебхука")
  }
  await maxRequest(token, "/subscriptions", { url: url.href, update_types: ["bot_added", "bot_removed"], secret })
  return "Постоянное получение событий подключено"
}
