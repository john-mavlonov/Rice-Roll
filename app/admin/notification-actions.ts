"use server"

import { requireAdmin } from "@/lib/admin-auth"
import { prisma } from "@/lib/db"
import { decryptIntegrationSecret, encryptIntegrationSecret, getIntegrationConfig } from "@/lib/integrations"
import { applyMaxEvent } from "@/lib/max-events"
import { MaxApiError, maxRequest, sendMaxText } from "@/lib/max-bot"
import { getUnknownTelegramTemplateVariables, previewValues, renderTelegramOrderTemplate, truncateOrderNotification } from "@/lib/telegram-template"
import { redirect } from "next/navigation"
import { revalidatePath } from "next/cache"
import { getAdminPath } from "@/lib/admin-path"
import { dispatchNotifications } from "@/lib/order-notifications"

export type MaxActionResult = { ok: boolean; message: string }

const MAX_WEBHOOK_SECRET_PATTERN = /^[a-zA-Z0-9_-]{16,256}$/

async function maxConnection() {
  const settings = await prisma.integrationSettings.findUnique({ where: { id: "default" } })
  const token = decryptIntegrationSecret(settings?.maxTokenEncrypted)
  if (!token || !settings?.maxBotId) throw new Error("Сначала подключите бота")
  return { token, botId: settings.maxBotId }
}

function toMaxFailure(error: unknown, fallback: string): MaxActionResult {
  if (error instanceof MaxApiError) return { ok: false, message: error.message }
  if (error instanceof Error && error.message) return { ok: false, message: error.message }
  return { ok: false, message: fallback }
}

export async function connectMax(token: string): Promise<MaxActionResult> {
  await requireAdmin()
  try {
    const key = token.trim() || (await maxConnection()).token
    if (key.length > 1024) return { ok: false, message: "Некорректный токен" }
    const bot = await maxRequest<{ user_id: string; name?: string; first_name?: string }>(key, "/me")
    if (!/^[0-9]+$/.test(bot.user_id)) return { ok: false, message: "MAX не вернул идентификатор бота" }
    const credentials = { maxTokenEncrypted: encryptIntegrationSecret(key), maxBotId: bot.user_id }
    await prisma.$transaction(async tx => {
      const current = await tx.integrationSettings.findUnique({ where: { id: "default" } })
      if (current?.maxBotId !== bot.user_id) await tx.maxRecipient.updateMany({ where: { botId: bot.user_id }, data: { selected: false } })
      await tx.integrationSettings.upsert({
        where: { id: "default" },
        create: { id: "default", ...credentials },
        update: { ...credentials, ...(current?.maxBotId !== bot.user_id ? { maxEnabled: false } : {}) },
      })
    })
    revalidatePath(`${await getAdminPath()}/plugins/telegram`)
    return { ok: true, message: `Подключён бот: ${bot.name || bot.first_name || bot.user_id}` }
  } catch (error) {
    return toMaxFailure(error, "Не удалось подключить бота MAX. Проверьте токен и соединение.")
  }
}

export async function discoverMaxGroup(): Promise<MaxActionResult> {
  await requireAdmin()
  try {
    const { token, botId } = await maxConnection()
    const started = Date.now()
    type Update = { update_type: string; timestamp: number; chat_id: string; is_channel?: boolean }
    let marker: string | null = null
    let added = 0
    do {
      const params = new URLSearchParams({ timeout: "8", types: "bot_added,bot_removed" })
      if (marker) params.set("marker", marker)
      const result: { updates?: Update[]; marker?: string } = await maxRequest(token, "/updates?" + params)
      for (const event of result.updates ?? []) {
        // Пропускаем устаревшие события (например, бот уже удалён из группы — 403/404), чтобы не блокировать очередь.
        try {
          if (await applyMaxEvent(token, botId, event)) added++
        } catch (eventError) {
          if (eventError instanceof MaxApiError && [403, 404].includes(eventError.status)) continue
          throw eventError
        }
      }
      marker = result.marker ?? null
      if (added) break
    } while (Date.now() - started < 40000)
    revalidatePath(`${await getAdminPath()}/plugins/telegram`)
    return {
      ok: true,
      message: added
        ? "Группа привязана. Проверьте тестовое сообщение."
        : "Группа не обнаружена. Запустите привязку и добавьте бота в группу.",
    }
  } catch (error) {
    return toMaxFailure(error, "Не удалось выполнить поиск групп MAX.")
  }
}

export async function saveNotificationChannels(form: FormData) {
  await requireAdmin()
  const plugins = `${await getAdminPath()}/plugins`
  const notice = crypto.randomUUID()
  const telegramEnabled = form.has("telegram")
  const maxEnabled = form.has("max")
  if (telegramEnabled || maxEnabled) {
    const config = await getIntegrationConfig()
    const unknownVariables = getUnknownTelegramTemplateVariables(config.telegramOrderTemplate)
    if (unknownVariables.length) redirect(`${plugins}/telegram?tab=template&error=telegram-template&_notice=${notice}`)
  }
  if (telegramEnabled) {
    const config = await getIntegrationConfig()
    const workerReady = config.telegramTransport !== "CLOUDFLARE_WORKER" || config.telegramWorkers.some(w => w.enabled && w.secret)
    if (!config.telegramBotToken || !config.telegramChatId || !workerReady) redirect(`${plugins}/telegram?tab=telegram&error=telegram-channel&_notice=${notice}`)
  }
  if (maxEnabled) {
    const current = await prisma.integrationSettings.findUnique({ where: { id: "default" } })
    const token = decryptIntegrationSecret(current?.maxTokenEncrypted)
    const groups = current?.maxBotId ? await prisma.maxRecipient.count({ where: { botId: current.maxBotId, selected: true, available: true } }) : 0
    if (!current?.maxBotId || !token || !groups) redirect(`${plugins}/telegram?tab=max&error=max-channel&_notice=${notice}`)
  }
  const data = { telegramOrderNotificationsEnabled: telegramEnabled, maxEnabled }
  await prisma.integrationSettings.upsert({ where: { id: "default" }, create: { id: "default", ...data }, update: data })
  revalidatePath(plugins)
  revalidatePath(`${plugins}/telegram`)
  const tab = form.get("tab")
  redirect(`${plugins}/telegram?saved=1&tab=${tab === "max" || tab === "template" ? tab : "telegram"}&_notice=${notice}`)
}

export async function linkMaxChat(value: string): Promise<MaxActionResult> {
  await requireAdmin()
  try {
    const chatId = value.trim()
    if (!/^-?\d{1,20}$/.test(chatId)) return { ok: false, message: "Некорректный ID чата" }
    const { token, botId } = await maxConnection()
    const chat = await maxRequest<{ type: string; title?: string }>(token, `/chats/${chatId}`)
    if (chat.type !== "chat") return { ok: false, message: "Нужна группа MAX (каналы и личные чаты не поддерживаются)" }
    await maxRequest(token, `/chats/${chatId}/members/me`)
    const title = chat.title || chatId
    await prisma.maxRecipient.upsert({
      where: { botId_chatId: { botId, chatId } },
      create: { botId, chatId, title, available: true, lastEvent: BigInt(Date.now()) },
      update: { title, available: true, lastEvent: BigInt(Date.now()) },
    })
    revalidatePath(`${await getAdminPath()}/plugins/telegram`)
    return { ok: true, message: `Группа в списке: ${title}` }
  } catch (error) {
    return toMaxFailure(error, "Не удалось привязать группу MAX. Проверьте ID и права бота.")
  }
}

export async function saveMaxRecipients(botId: string, ids: string[]): Promise<MaxActionResult> {
  await requireAdmin()
  try {
    await prisma.$transaction(async tx => {
      const current = await tx.integrationSettings.findUnique({ where: { id: "default" }, select: { maxBotId: true } })
      if (current?.maxBotId !== botId) throw new Error("Бот изменился. Обновите страницу.")
      await tx.maxRecipient.updateMany({ where: { botId }, data: { selected: false } })
      await tx.maxRecipient.updateMany({ where: { botId, id: { in: ids }, available: true }, data: { selected: true } })
    })
    revalidatePath(`${await getAdminPath()}/plugins/telegram`)
    return { ok: true, message: "Получатели сохранены" }
  } catch (error) {
    return toMaxFailure(error, "Не удалось сохранить получателей MAX.")
  }
}

export async function testMaxGroup(id: string): Promise<MaxActionResult> {
  await requireAdmin()
  try {
    const { token, botId } = await maxConnection()
    const group = await prisma.maxRecipient.findFirst({ where: { id, botId, available: true } })
    if (!group) return { ok: false, message: "Выбранная группа больше недоступна." }
    const { telegramOrderTemplate } = await getIntegrationConfig()
    const unknown = getUnknownTelegramTemplateVariables(telegramOrderTemplate)
    if (unknown.length) return { ok: false, message: `Неизвестные теги шаблона: ${unknown.map(name => `{${name}}`).join(", ")}` }
    await sendMaxText(token, group.chatId, truncateOrderNotification(renderTelegramOrderTemplate(telegramOrderTemplate, previewValues)))
    return { ok: true, message: `Тестовый заказ отправлен: ${group.title}` }
  } catch (error) {
    return toMaxFailure(error, "Не удалось отправить тестовый заказ в MAX.")
  }
}

export async function retryDelivery(form: FormData) {
  await requireAdmin()
  const id = String(form.get("id") ?? "")
  const job = await prisma.notificationDelivery.findUnique({ where: { id } })
  if (!job) return
  await prisma.notificationDelivery.updateMany({
    where: { id, OR: [{ status: { in: ["failed", "unknown"] } }, { status: "pending", attempts: { gt: 0 } }] },
    data: { status: "pending", attempts: 0, nextAttempt: new Date(), error: null },
  })
  await dispatchNotifications(job.orderId)
  revalidatePath(`${await getAdminPath()}/orders`)
}

export async function subscribeMaxEvents(): Promise<MaxActionResult> {
  await requireAdmin()
  try {
    const { token, botId } = await maxConnection()
    const secret = process.env.MAX_WEBHOOK_SECRET
    const siteUrl = process.env.NEXT_PUBLIC_SITE_URL
    if (!siteUrl || !secret || !MAX_WEBHOOK_SECRET_PATTERN.test(secret)) {
      return { ok: false, message: "Укажите публичный HTTPS-адрес сайта и секрет вебхука (16–256 символов: латиница, цифры, - и _)" }
    }
    const url = new URL(`/api/max/events/${botId}`, siteUrl)
    if (url.protocol !== "https:") {
      return { ok: false, message: "Для webhook MAX требуется публичный HTTPS-адрес сайта" }
    }
    await maxRequest(token, "/subscriptions", { url: url.href, update_types: ["bot_added", "bot_removed"], secret })
    return { ok: true, message: "Постоянное получение событий подключено" }
  } catch (error) {
    return toMaxFailure(error, "Не удалось подключить webhook MAX.")
  }
}
