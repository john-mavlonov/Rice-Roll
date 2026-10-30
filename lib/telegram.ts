import type { Prisma } from "@prisma/client"
import { escapeHtml, formatPrice } from "@/lib/format"

const orderWithItems = {
  items: { orderBy: { productName: "asc" as const } },
}

type OrderForNotification = Prisma.OrderGetPayload<{ include: typeof orderWithItems }>

type TelegramApiResponse = {
  ok?: boolean
  description?: string
  result?: { username?: string; first_name?: string }
}

function telegramConfig() {
  const token = process.env.TELEGRAM_BOT_TOKEN?.trim()
  const chatId = process.env.TELEGRAM_CHAT_ID?.trim()
  return token && chatId ? { token, chatId } : null
}

export function isTelegramConfigured() {
  return Boolean(telegramConfig())
}

async function telegramRequest<T extends TelegramApiResponse>(method: string, body?: Record<string, unknown>) {
  const config = telegramConfig()
  if (!config) throw new Error("Telegram notification is not configured")

  const response = await fetch(`https://api.telegram.org/bot${config.token}/${method}`, {
    method: body ? "POST" : "GET",
    headers: body ? { "content-type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
    cache: "no-store",
    signal: AbortSignal.timeout(8000),
  })
  const data = await response.json().catch(() => null) as T | null
  if (!response.ok || !data?.ok) {
    const status = response.status
    throw new Error(`Telegram API returned status ${status}`)
  }
  return data
}

export async function testTelegramConnection() {
  const config = telegramConfig()
  if (!config) return { configured: false, botName: null as string | null }
  const result = await telegramRequest<TelegramApiResponse>("getMe")
  const firstName = result.result?.first_name ?? ""
  const username = result.result?.username ? `@${result.result.username}` : ""
  return { configured: true, botName: [firstName, username].filter(Boolean).join(" ") || "Бот подключён" }
}

export async function sendTelegramOrder(order: OrderForNotification) {
  const config = telegramConfig()
  if (!config) throw new Error("Telegram notification is not configured")

  const fulfillment = order.fulfillment === "DELIVERY" ? "Доставка" : "Самовывоз"
  const payment = order.paymentMethod === "TRANSFER" ? "Перевод" : "Наличные при самовывозе"
  const lines = [
    `<b>Новый заказ ${escapeHtml(order.orderNumber)}</b>`,
    `${fulfillment} · ${payment}`,
    `Имя: ${escapeHtml(order.customerName)}`,
    `Телефон: ${escapeHtml(order.phone)}`,
  ]

  if (order.address) lines.push(`Адрес: ${escapeHtml(order.address)}`)
  if (order.distanceKm) lines.push(`Расстояние: ${escapeHtml(order.distanceKm.toString())} км`)
  if (order.outOfZone) lines.push("⚠️ Адрес за пределами обычной зоны доставки")
  lines.push("", "<b>Состав заказа</b>")
  for (const item of order.items) {
    lines.push(`${escapeHtml(item.productName)} × ${item.quantity} — ${escapeHtml(formatPrice(item.lineTotal.toString()))}`)
  }
  if (order.comment) lines.push("", `Комментарий: ${escapeHtml(order.comment)}`)
  lines.push("", `Сумма: <b>${escapeHtml(formatPrice(order.total.toString()))}</b>`)

  await telegramRequest<TelegramApiResponse>("sendMessage", {
    chat_id: config.chatId,
    text: lines.join("\n"),
    parse_mode: "HTML",
    disable_web_page_preview: true,
  })
}

export async function sendTelegramTestMessage() {
  await telegramRequest<TelegramApiResponse>("sendMessage", {
    chat_id: telegramConfig()?.chatId,
    text: "Проверка связи NAMI: уведомления о заказах подключены.",
    disable_web_page_preview: true,
  })
}
