// Тип Prisma для описания заказа из базы
import type { Prisma } from "@prisma/client"
// Форматирование цены в рубли
import { formatPrice } from "@/lib/format"
// Получение настроек интеграций (токен бота, чат, шаблон)
import { getIntegrationConfig, type IntegrationConfig } from "@/lib/integrations"
import { getStoreContext } from "@/lib/storefront"
// Шаблон сообщения и функция подстановки значений
import { DEFAULT_TELEGRAM_ORDER_TEMPLATE, ORDER_NOTIFICATION_MAX_LENGTH, previewValues, renderTelegramOrderTemplate, type TelegramOrderTemplateValues } from "@/lib/telegram-template"

// Какие связанные данные подгружать вместе с заказом: позиции, отсортированные по названию
const orderWithItems = {
  // Позиции заказа по алфавиту
  items: { orderBy: { productName: "asc" as const } },
}

// Тип заказа вместе с его позициями
type OrderForNotification = Prisma.OrderGetPayload<{ include: typeof orderWithItems }>
// Тип рабочих настроек Telegram
type TelegramConfig = {
  token: string
  chatId: string
  orderTemplate: string
  orderNotificationsEnabled: boolean
  transport: IntegrationConfig["telegramTransport"]
  workerUrl: string | null
  workerSecret: string | null
}

// Тип ответа Telegram API
type TelegramApiResponse = {
  ok?: boolean
  description?: string
  error_code?: number
  parameters?: { retry_after?: number }
  result?: { message_id?: number; username?: string; first_name?: string }
}

export class TelegramApiError extends Error {
  constructor(readonly telegramStatusCode: number, message: string, readonly retryAfter?: number) {
    super(message)
    this.name = "TelegramApiError"
  }
}

export class TelegramTransportError extends Error {
  constructor(readonly transport: IntegrationConfig["telegramTransport"], readonly errorType: string) {
    super("The selected Telegram transport could not be reached.")
    this.name = "TelegramTransportError"
  }
}

// Возвращает настройки Telegram или null, если они не заполнены
async function telegramConfig(): Promise<TelegramConfig | null> {
  const integrations = await getIntegrationConfig()
  const token = integrations.telegramBotToken?.trim()
  const chatId = integrations.telegramChatId?.trim()
  const workerUrl = integrations.telegramWorkerUrl
  const workerSecret = integrations.telegramWorkerSecret
  if (!token || !chatId) return null
  if (integrations.telegramTransport === "CLOUDFLARE_WORKER" && (!workerUrl || !workerSecret)) return null
  return {
    token,
    chatId,
    orderTemplate: integrations.telegramOrderTemplate,
    orderNotificationsEnabled: integrations.telegramOrderNotificationsEnabled,
    transport: integrations.telegramTransport,
    workerUrl,
    workerSecret,
  }
}

// Универсальный запрос к Telegram Bot API через выбранный транспорт
async function telegramRequest<T extends TelegramApiResponse>(config: TelegramConfig, method: string, body?: Record<string, unknown>) {
  const viaWorker = config.transport === "CLOUDFLARE_WORKER"
  const requestUrl = viaWorker
    ? new URL("/telegram", config.workerUrl!).toString()
    : `https://api.telegram.org/bot${config.token}/${method}`
  const requestBody = viaWorker
    ? JSON.stringify({ botToken: config.token, method, body })
    : body ? JSON.stringify(body) : undefined
  const requestHeaders = new Headers()
  if (viaWorker) {
    requestHeaders.set("content-type", "application/json")
    requestHeaders.set("authorization", `Bearer ${config.workerSecret}`)
  } else if (body) {
    requestHeaders.set("content-type", "application/json")
  }
  let response: Response

  try {
    response = await fetch(requestUrl, {
      method: viaWorker || body ? "POST" : "GET",
      headers: requestHeaders,
      body: requestBody,
      cache: "no-store",
      signal: AbortSignal.timeout(viaWorker ? 12000 : 8000),
    })
  } catch (error) {
    throw new TelegramTransportError(config.transport, error instanceof TypeError && error.cause && typeof error.cause === "object" && "code" in error.cause ? String(error.cause.code) : error instanceof Error ? error.name : "UnknownError")
  }

  const data = await response.json().catch(() => null) as T | null
  if (!response.ok || !data?.ok) {
    const statusCode = typeof data?.error_code === "number" ? data.error_code : response.status
    const description = data?.description?.replaceAll(config.token, "[токен скрыт]").trim()
    throw new TelegramApiError(statusCode, description || `HTTP ${response.status}`, data?.parameters?.retry_after)
  }
  return data
}


// Проверяет подключение бота (кнопка «Проверить» в админке)
export async function testTelegramConnection() {
  // Берём настройки
  const config = await telegramConfig()
  // Если не настроено — сообщаем об этом
  if (!config) return { configured: false, botName: null as string | null, orderNotificationsEnabled: false }
  // Запрашиваем у Telegram информацию о боте
  const result = await telegramRequest<TelegramApiResponse>(config, "getMe")
  // Имя бота
  const firstName = result.result?.first_name ?? ""
  // Username бота с @
  const username = result.result?.username ? `@${result.result.username}` : ""
  // Возвращаем статус и название бота
  return { configured: true, botName: [firstName, username].filter(Boolean).join(" ") || "Бот подключён", orderNotificationsEnabled: config.orderNotificationsEnabled }
}

// Отправляет уведомление о новом заказе в Telegram
export function renderOrderMessage(order: OrderForNotification, template: string, timeZone: string) {
  // Готовим значения для переменных шаблона
  const values: TelegramOrderTemplateValues = {
    // Номер заказа
    order_number: order.orderNumber,
    // Имя клиента
    customer_name: order.customerName,
    // Телефон
    phone: order.phone,
    // Список товаров построчно, либо прочерк
    products: order.items.length
      ? order.items.map((item) => `• ${item.productName} × ${item.quantity} — ${formatPrice(item.lineTotal.toString())}`).join("\n")
      : "—",
    // Стоимость товаров до скидки
    subtotal: formatPrice(order.subtotal.toString()),
    // Скидка при самовывозе
    pickup_discount: Number(order.discountAmount.toString()) > 0 ? `−${formatPrice(order.discountAmount.toString())}` : "—",
    // Стоимость доставки
    delivery_price: formatPrice(order.deliveryFee.toString()),
    // Итоговая сумма
    total_price: formatPrice(order.total.toString()),
    // Адрес или прочерк
    address: order.address?.trim() || "—",
    // Понятное название способа оплаты
    payment_method: order.paymentMethod === "TRANSFER" ? "Перевод" : "Наличные при самовывозе",
    // Понятное название способа получения
    fulfillment: order.fulfillment === "DELIVERY" ? "Доставка" : "Самовывоз",
    // Предзаказ с датой и временем в часовом поясе магазина
    preorder: order.scheduledFor ? `Да, ${new Intl.DateTimeFormat("ru-RU", { dateStyle: "medium", timeStyle: "short", timeZone }).format(order.scheduledFor)}` : "Нет",
    // Комментарий или прочерк
    comment: order.comment?.trim() || "—",
    // Расстояние в километрах, если оно рассчитано
    distance: order.distanceKm === null
      ? "—"
      : `${new Intl.NumberFormat("ru-RU", { maximumFractionDigits: 1 }).format(Number(order.distanceKm.toString()))} км`,
    // Пометка, если адрес вне зоны доставки
    out_of_zone: order.outOfZone ? "Да — адрес за пределами обычной зоны доставки" : "Нет",
  }
  // Подставляем значения в шаблон
  const rendered = renderTelegramOrderTemplate(template || DEFAULT_TELEGRAM_ORDER_TEMPLATE, values).trim()
  // Пустое сообщение отправлять нельзя
  if (!rendered) throw new Error("Telegram order template produced an empty message")
  // Если адрес не удалось проверить автоматически — добавляем предупреждение
  const manualReviewNote = order.fulfillment === "DELIVERY" && order.addressVerificationStatus === "MANUAL_REVIEW"
    ? "\n\nАдрес не проверен автоматически — требуется ручная проверка."
    : ""
  // Обрезаем текст до лимита Telegram (4096 символов)
  const message = rendered + manualReviewNote
  if (Array.from(message).length <= ORDER_NOTIFICATION_MAX_LENGTH) return message
  const summary = `\n…\nТовары: ${values.subtotal} · Скидка: ${values.pickup_discount} · Итого: ${values.total_price}${manualReviewNote}`
  const summaryLength = Array.from(summary).length
  return Array.from(message).slice(0, ORDER_NOTIFICATION_MAX_LENGTH - summaryLength).join("").replace(/[\uD800-\uDBFF]$/, "") + summary
}

export async function sendTelegramText(text: string, target: string) {
  const config = await telegramConfig()
  if (!config || !config.orderNotificationsEnabled || config.chatId !== target) throw new Error("Telegram отключён или адресат изменён")
  const data = await telegramRequest(config, "sendMessage", { chat_id: target, text, disable_web_page_preview: true })
  const messageId = data.result?.message_id
  if (!Number.isSafeInteger(messageId)) throw new TelegramApiError(502, "Telegram вернул успешный ответ без message_id")
  return String(messageId)
}

export async function sendTelegramOrder(order: OrderForNotification) {
  const config = await telegramConfig()
  if (!config || !config.orderNotificationsEnabled) return false
  const { settings } = await getStoreContext()
  await sendTelegramText(renderOrderMessage(order, config.orderTemplate, settings.timeZone), config.chatId)
  return true
}

// Отправляет тестовое сообщение
export async function sendTelegramTestMessage() {
  // Загружаем настройки
  const config = await telegramConfig()
  // Без настроек или при выключенном плагине отправлять нельзя
  if (!config || !config.orderNotificationsEnabled) throw new Error("Telegram notification plugin is disabled or not configured")
  await sendTelegramText(renderTelegramOrderTemplate(config.orderTemplate, previewValues), config.chatId)
}
