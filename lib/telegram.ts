// Тип Prisma для описания заказа из базы
import type { Prisma } from "@prisma/client"
// Форматирование цены в рубли
import { formatPrice } from "@/lib/format"
// Получение настроек интеграций (токен бота, чат, шаблон)
import { getIntegrationConfig, type IntegrationConfig } from "@/lib/integrations"
import { getStoreContext } from "@/lib/storefront"
import { callWorker, orderedWorkers, WorkerNetworkError, workerRejected, isTelegramError, type TelegramWorker, type WorkerStrategy } from "@/lib/telegram-worker-pool"
import { logAppEvent } from "@/lib/app-logger"
// Шаблон сообщения и функция подстановки значений
import { DEFAULT_TELEGRAM_ORDER_TEMPLATE, ORDER_NOTIFICATION_MAX_LENGTH, getUnknownTelegramTemplateVariables, previewValues, renderTelegramOrderTemplate, truncateOrderNotification, type TelegramOrderTemplateValues } from "@/lib/telegram-template"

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
  workers: TelegramWorker[]
  strategy: WorkerStrategy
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
  const workers = integrations.telegramWorkers
  if (!token || !chatId) return null
  if (integrations.telegramTransport === "CLOUDFLARE_WORKER" && !workers.some(w => w.enabled && w.secret)) return null
  return {
    token,
    chatId,
    orderTemplate: integrations.telegramOrderTemplate,
    orderNotificationsEnabled: integrations.telegramOrderNotificationsEnabled,
    transport: integrations.telegramTransport,
    workers,
    strategy: integrations.telegramWorkerStrategy,
  }
}

// A failed preflight never sends an order. A lost send response may be ambiguous.
const cooldown = new Map<string, number>()
function routeKey(w: TelegramWorker) { return w.id + ":" + w.url }
function apiError(data: TelegramApiResponse | null, status: number, token: string) {
  const code = typeof data?.error_code === "number" ? data.error_code : status
  const description = typeof data?.description === "string" ? data.description.replaceAll(token, "[токен скрыт]").slice(0, 300) : ""
  return new TelegramApiError(code, description || `HTTP ${status}`, data?.parameters?.retry_after)
}
async function reportWorker(w: TelegramWorker, event: string) {
  // Do not log request bodies, URL credentials, secrets or customer data.
  await logAppEvent({ level: event === "success" ? "INFO" : "WARN", category: "notifications", event: "telegram.worker." + event, message: "Telegram worker: " + event, route: "telegram.worker", metadata: { workerId: w.id, provider: w.provider } }).catch(() => undefined)
}
async function workerRequest<T extends TelegramApiResponse>(config: TelegramConfig, method: string, body?: Record<string, unknown>, onlyWorker?: string): Promise<T> {
  const deadline = Date.now() + 55000
  const candidates = onlyWorker ? config.workers.filter(w => w.id === onlyWorker) : orderedWorkers(config.workers, config.strategy)
  const ready = candidates.filter(w => w.secret && (onlyWorker || (cooldown.get(routeKey(w)) || 0) <= Date.now()))
  if (onlyWorker && !ready.length) throw new TelegramApiError(400, "Worker не найден или не настроен")
  const fail = async (w: TelegramWorker) => {
    cooldown.set(routeKey(w), Date.now() + 30000)
    await reportWorker(w, "unavailable")
  }
  for (const w of ready) {
    // Bound a complete attempt below the notification queue lease (120 seconds).
    if (deadline - Date.now() < (method === "sendMessage" ? 14000 : 1000)) break
    let probe
    try {
      probe = await callWorker(w, { botToken: config.token, method: "getMe" }, Math.min(8000, deadline - Date.now()))
    } catch { await fail(w); continue }
    const pre = probe.data as T | null
    if (!pre?.ok || !pre.result || probe.status !== 200) {
      if (workerRejected(pre)) {
        if (probe.status === 400 || probe.status === 413) throw apiError(pre, probe.status, config.token)
        await fail(w); continue
      }
      if (probe.upstream && isTelegramError(pre, true) && pre?.error_code && pre.error_code < 500) throw apiError(pre, probe.status, config.token)
      await fail(w); continue
    }
    if (method === "getMe") { cooldown.delete(routeKey(w)); await reportWorker(w, "success"); return pre }
    let response
    try {
      response = await callWorker(w, { botToken: config.token, method, body }, Math.min(12000, deadline - Date.now()))
    } catch (error) {
      if (error instanceof WorkerNetworkError && error.safeToRetry) { await fail(w); continue }
      await fail(w)
      throw new TelegramTransportError(config.transport, "DELIVERY_UNKNOWN")
    }
    const data = response.data as T | null
    if (response.status === 200 && data?.ok === true) {
      cooldown.delete(routeKey(w)); await reportWorker(w, "success"); return data
    }
    if (workerRejected(data)) {
      if (response.status === 400 || response.status === 413) throw apiError(data, response.status, config.token)
      await fail(w); continue
    }
    if (response.upstream && isTelegramError(data, true) && data?.error_code && data.error_code < 500) throw apiError(data, response.status, config.token)
    await fail(w)
    throw new TelegramTransportError(config.transport, "DELIVERY_UNKNOWN")
  }
  throw new TelegramTransportError(config.transport, "WORKERS_UNAVAILABLE")
}

// Direct mode is explicit; never silently bypass a configured proxy pool.
async function telegramRequest<T extends TelegramApiResponse>(config: TelegramConfig, method: string, body?: Record<string, unknown>, onlyWorker?: string): Promise<T> {
  if (config.transport === "CLOUDFLARE_WORKER" || onlyWorker) return workerRequest<T>(config, method, body, onlyWorker)
  let response: Response
  try {
    response = await fetch(`https://api.telegram.org/bot${config.token}/${method}`, {
      method: body ? "POST" : "GET",
      headers: body ? { "content-type": "application/json" } : undefined,
      body: body ? JSON.stringify(body) : undefined,
      cache: "no-store", redirect: "error", signal: AbortSignal.timeout(8000),
    })
  } catch (error) {
    throw new TelegramTransportError(config.transport, error instanceof TypeError && error.cause && typeof error.cause === "object" && "code" in error.cause ? String(error.cause.code) : error instanceof Error ? error.name : "UnknownError")
  }
  const data = await response.json().catch(() => null) as T | null
  if (!response.ok || !data?.ok) throw apiError(data, response.status, config.token)
  return data
}

// Проверяет подключение бота (кнопка «Проверить» в админке)
export async function testTelegramConnection(workerId?: string) {
  // Берём настройки
  const config = await telegramConfig()
  // Если не настроено — сообщаем об этом
  if (!config) return { configured: false, botName: null as string | null, orderNotificationsEnabled: false }
  // Запрашиваем у Telegram информацию о боте
  const result = await telegramRequest<TelegramApiResponse>(config, "getMe", undefined, workerId)
  // Имя бота
  const firstName = result.result?.first_name ?? ""
  // Username бота с @
  const username = result.result?.username ? `@${result.result.username}` : ""
  // Возвращаем статус и название бота
  return { configured: true, botName: [firstName, username].filter(Boolean).join(" ") || "Бот подключён", orderNotificationsEnabled: config.orderNotificationsEnabled }
}

// Отправляет уведомление о новом заказе в Telegram
export function renderOrderMessage(order: OrderForNotification, template: string, timeZone: string) {
  const activeTemplate = template.trim() ? template : DEFAULT_TELEGRAM_ORDER_TEMPLATE
  const unknownVariables = getUnknownTelegramTemplateVariables(activeTemplate)
  if (unknownVariables.length) {
    throw new Error(`Неизвестные теги шаблона заказа: ${unknownVariables.map(name => `{${name}}`).join(", ")}`)
  }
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
  const rendered = renderTelegramOrderTemplate(activeTemplate, values).trim()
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

export async function sendTelegramText(text: string, target: string, workerId?: string) {
  const config = await telegramConfig()
  if (!config || !config.orderNotificationsEnabled || config.chatId !== target) throw new Error("Telegram отключён или адресат изменён")
  const data = await telegramRequest(config, "sendMessage", { chat_id: target, text, disable_web_page_preview: true }, workerId)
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
export async function sendTelegramTestMessage(workerId?: string) {
  // Загружаем настройки
  const config = await telegramConfig()
  // Без настроек или при выключенном плагине отправлять нельзя
  if (!config || !config.orderNotificationsEnabled) throw new Error("Telegram notification plugin is disabled or not configured")
  const unknownVariables = getUnknownTelegramTemplateVariables(config.orderTemplate)
  if (unknownVariables.length) throw new Error(`Неизвестные теги шаблона: ${unknownVariables.map(name => `{${name}}`).join(", ")}`)
  await sendTelegramText(truncateOrderNotification(renderTelegramOrderTemplate(config.orderTemplate, previewValues)), config.chatId, workerId)
}
