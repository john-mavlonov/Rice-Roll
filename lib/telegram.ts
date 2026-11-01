import type { Prisma } from "@prisma/client"
import { formatPrice } from "@/lib/format"
import { getIntegrationConfig } from "@/lib/integrations"
import { DEFAULT_TELEGRAM_ORDER_TEMPLATE, renderTelegramOrderTemplate, type TelegramOrderTemplateValues } from "@/lib/telegram-template"

const orderWithItems = {
  items: { orderBy: { productName: "asc" as const } },
}

type OrderForNotification = Prisma.OrderGetPayload<{ include: typeof orderWithItems }>
type TelegramConfig = { token: string; chatId: string; orderTemplate: string }

type TelegramApiResponse = {
  ok?: boolean
  description?: string
  result?: { username?: string; first_name?: string }
}

async function telegramConfig(): Promise<TelegramConfig | null> {
  const integrations = await getIntegrationConfig()
  const token = integrations.telegramBotToken?.trim()
  const chatId = integrations.telegramChatId?.trim()
  return token && chatId ? { token, chatId, orderTemplate: integrations.telegramOrderTemplate } : null
}

async function telegramRequest<T extends TelegramApiResponse>(config: TelegramConfig, method: string, body?: Record<string, unknown>) {
  const response = await fetch(`https://api.telegram.org/bot${config.token}/${method}`, {
    method: body ? "POST" : "GET",
    headers: body ? { "content-type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
    cache: "no-store",
    signal: AbortSignal.timeout(8000),
  })
  const data = await response.json().catch(() => null) as T | null
  if (!response.ok || !data?.ok) throw new Error(`Telegram API returned status ${response.status}`)
  return data
}

export async function testTelegramConnection() {
  const config = await telegramConfig()
  if (!config) return { configured: false, botName: null as string | null }
  const result = await telegramRequest<TelegramApiResponse>(config, "getMe")
  const firstName = result.result?.first_name ?? ""
  const username = result.result?.username ? `@${result.result.username}` : ""
  return { configured: true, botName: [firstName, username].filter(Boolean).join(" ") || "Бот подключён" }
}

export async function sendTelegramOrder(order: OrderForNotification) {
  const config = await telegramConfig()
  if (!config) throw new Error("Telegram notification is not configured")

  const values: TelegramOrderTemplateValues = {
    order_number: order.orderNumber,
    customer_name: order.customerName,
    phone: order.phone,
    products: order.items.length
      ? order.items.map((item) => `• ${item.productName} × ${item.quantity} — ${formatPrice(item.lineTotal.toString())}`).join("\n")
      : "—",
    subtotal: formatPrice(order.subtotal.toString()),
    delivery_price: formatPrice(order.deliveryFee.toString()),
    total_price: formatPrice(order.total.toString()),
    address: order.address?.trim() || "—",
    payment_method: order.paymentMethod === "TRANSFER" ? "Перевод" : "Наличные при самовывозе",
    fulfillment: order.fulfillment === "DELIVERY" ? "Доставка" : "Самовывоз",
    comment: order.comment?.trim() || "—",
    distance: order.distanceKm === null
      ? "—"
      : `${new Intl.NumberFormat("ru-RU", { maximumFractionDigits: 1 }).format(Number(order.distanceKm.toString()))} км`,
    out_of_zone: order.outOfZone ? "Да — адрес за пределами обычной зоны доставки" : "Нет",
  }
  const rendered = renderTelegramOrderTemplate(config.orderTemplate || DEFAULT_TELEGRAM_ORDER_TEMPLATE, values).trim()
  if (!rendered) throw new Error("Telegram order template produced an empty message")
  const manualReviewNote = order.fulfillment === "DELIVERY" && order.addressVerificationStatus === "MANUAL_REVIEW"
    ? "\n\nАдрес не проверен автоматически — требуется ручная проверка."
    : ""
  const text = Array.from(`${rendered}${manualReviewNote}`).slice(0, 4096).join("")

  await telegramRequest<TelegramApiResponse>(config, "sendMessage", {
    chat_id: config.chatId,
    text,
    disable_web_page_preview: true,
  })
}

export async function sendTelegramTestMessage() {
  const config = await telegramConfig()
  if (!config) throw new Error("Telegram notification is not configured")
  await telegramRequest<TelegramApiResponse>(config, "sendMessage", {
    chat_id: config.chatId,
    text: "Проверка связи NAMI: уведомления о заказах подключены.",
    disable_web_page_preview: true,
  })
}
