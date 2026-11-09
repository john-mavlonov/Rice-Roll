// Тип Prisma для описания заказа из базы
import type { Prisma } from "@prisma/client"
// Форматирование цены в рубли
import { formatPrice } from "@/lib/format"
// Получение настроек интеграций (токен бота, чат, шаблон)
import { getIntegrationConfig } from "@/lib/integrations"
import { getStoreContext } from "@/lib/storefront"
// Шаблон сообщения и функция подстановки значений
import { DEFAULT_TELEGRAM_ORDER_TEMPLATE, renderTelegramOrderTemplate, type TelegramOrderTemplateValues } from "@/lib/telegram-template"

// Какие связанные данные подгружать вместе с заказом: позиции, отсортированные по названию
const orderWithItems = {
  // Позиции заказа по алфавиту
  items: { orderBy: { productName: "asc" as const } },
}

// Тип заказа вместе с его позициями
type OrderForNotification = Prisma.OrderGetPayload<{ include: typeof orderWithItems }>
// Тип рабочих настроек Telegram
type TelegramConfig = { token: string; chatId: string; orderTemplate: string; orderNotificationsEnabled: boolean }

// Тип ответа Telegram API
type TelegramApiResponse = {
  // Признак успеха
  ok?: boolean
  // Описание ошибки
  description?: string
  // Код ошибки Telegram
  error_code?: number
  // Данные бота (для метода getMe)
  result?: { username?: string; first_name?: string }
}

export class TelegramApiError extends Error {
  constructor(readonly telegramStatusCode: number, message: string) {
    super(message)
    this.name = "TelegramApiError"
  }
}

// Возвращает настройки Telegram или null, если они не заполнены
async function telegramConfig(): Promise<TelegramConfig | null> {
  // Загружаем настройки интеграций
  const integrations = await getIntegrationConfig()
  // Токен бота без пробелов
  const token = integrations.telegramBotToken?.trim()
  // Идентификатор чата без пробелов
  const chatId = integrations.telegramChatId?.trim()
  // Если есть и токен, и чат — возвращаем настройки, иначе null
  return token && chatId ? { token, chatId, orderTemplate: integrations.telegramOrderTemplate, orderNotificationsEnabled: integrations.telegramOrderNotificationsEnabled } : null
}

// Универсальный запрос к Telegram Bot API
async function telegramRequest<T extends TelegramApiResponse>(config: TelegramConfig, method: string, body?: Record<string, unknown>) {
  // Отправляем запрос на адрес бота
  const response = await fetch(`https://api.telegram.org/bot${config.token}/${method}`, {
    // Если есть тело — POST, иначе GET
    method: body ? "POST" : "GET",
    // Для POST сообщаем, что тело — JSON
    headers: body ? { "content-type": "application/json" } : undefined,
    // Тело запроса в JSON
    body: body ? JSON.stringify(body) : undefined,
    // Не кэшируем ответ
    cache: "no-store",
    // Ограничение ожидания — 8 секунд
    signal: AbortSignal.timeout(8000),
  })
  // Разбираем JSON, при ошибке получаем null
  const data = await response.json().catch(() => null) as T | null
  // Если Telegram вернул ошибку — передаём безопасное описание без токена бота
  if (!response.ok || !data?.ok) {
    const statusCode = typeof data?.error_code === "number" ? data.error_code : response.status
    const description = data?.description?.replaceAll(config.token, "[токен скрыт]").trim()
    throw new TelegramApiError(statusCode, description || `HTTP ${response.status}`)
  }
  // Возвращаем данные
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
export async function sendTelegramOrder(order: OrderForNotification) {
  const config = await telegramConfig()
  if (!config || !config.orderNotificationsEnabled) return false
  const { settings } = await getStoreContext()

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
    // Стоимость товаров
    subtotal: formatPrice(order.subtotal.toString()),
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
    preorder: order.scheduledFor ? `Да, ${new Intl.DateTimeFormat("ru-RU", { dateStyle: "medium", timeStyle: "short", timeZone: settings.timeZone }).format(order.scheduledFor)}` : "Нет",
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
  const rendered = renderTelegramOrderTemplate(config.orderTemplate || DEFAULT_TELEGRAM_ORDER_TEMPLATE, values).trim()
  // Пустое сообщение отправлять нельзя
  if (!rendered) throw new Error("Telegram order template produced an empty message")
  // Если адрес не удалось проверить автоматически — добавляем предупреждение
  const manualReviewNote = order.fulfillment === "DELIVERY" && order.addressVerificationStatus === "MANUAL_REVIEW"
    ? "\n\nАдрес не проверен автоматически — требуется ручная проверка."
    : ""
  // Обрезаем текст до лимита Telegram (4096 символов)
  const text = Array.from(`${rendered}${manualReviewNote}`).slice(0, 4096).join("")

  // Отправляем сообщение в чат
  await telegramRequest<TelegramApiResponse>(config, "sendMessage", {
    // Куда отправлять
    chat_id: config.chatId,
    // Что отправлять
    text,
    // Отключаем превью ссылок
    disable_web_page_preview: true,
  })
  return true
}

// Отправляет тестовое сообщение
export async function sendTelegramTestMessage() {
  // Загружаем настройки
  const config = await telegramConfig()
  // Без настроек или при выключенном плагине отправлять нельзя
  if (!config || !config.orderNotificationsEnabled) throw new Error("Telegram notification plugin is disabled or not configured")
  // Название магазина для тестового текста
  const { settings } = await getStoreContext()
  // Отправляем короткое тестовое сообщение
  await telegramRequest<TelegramApiResponse>(config, "sendMessage", {
    // Куда отправлять
    chat_id: config.chatId,
    // Текст проверки
    text: `Проверка связи ${settings.name}: уведомления о заказах подключены.`,
    // Отключаем превью ссылок
    disable_web_page_preview: true,
  })
}
