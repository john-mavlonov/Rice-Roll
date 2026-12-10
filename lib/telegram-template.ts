// Общий предел выбран ниже лимита Telegram и MAX, чтобы один шаблон работал в обоих каналах.
export const TELEGRAM_TEMPLATE_MAX_LENGTH = 3500
export const ORDER_NOTIFICATION_MAX_LENGTH = 4000

export const DEFAULT_TELEGRAM_ORDER_TEMPLATE = `🍣 Новый заказ №{order_number}

👤 Клиент: {customer_name}
📞 Телефон: {phone}

📦 Товары:
{products}

💰 Стоимость товаров: {subtotal}
Скидка при самовывозе: {pickup_discount}
🚚 Доставка: {delivery_price}
💵 Итого: {total_price}

📍 Адрес: {address}
💳 Оплата: {payment_method}
📦 Получение: {fulfillment}
🗓 Предзаказ: {preorder}

💬 Комментарий: {comment}`

export const TELEGRAM_TEMPLATE_VARIABLES = [
  { key: "order_number", description: "Номер заказа." },
  { key: "customer_name", description: "Имя клиента." },
  { key: "phone", description: "Телефон клиента." },
  { key: "products", description: "Список товаров, количество и стоимость каждой позиции." },
  { key: "subtotal", description: "Стоимость товаров до применения скидки, без доставки." },
  { key: "pickup_discount", description: "Размер скидки при самовывозе; если скидки нет, будет показано «—»." },
  { key: "delivery_price", description: "Стоимость доставки; для самовывоза — 0 ₽." },
  { key: "total_price", description: "Итоговая сумма заказа." },
  { key: "address", description: "Адрес доставки; если он не нужен, будет показано «—»." },
  { key: "payment_method", description: "Способ оплаты: перевод или наличные." },
  { key: "fulfillment", description: "Способ получения: доставка или самовывоз." },
  { key: "comment", description: "Комментарий клиента; если его нет, будет показано «—»." },
  { key: "distance", description: "Расстояние доставки; если не рассчитано, будет показано «—»." },
  { key: "out_of_zone", description: "Отмечен ли адрес как находящийся вне обычной зоны доставки." },
  { key: "preorder", description: "«Нет» для обычного заказа или «Да, дата и время» для предзаказа." },
] as const

export type TelegramOrderTemplateVariable = (typeof TELEGRAM_TEMPLATE_VARIABLES)[number]["key"]
export type TelegramOrderTemplateValues = Partial<Record<TelegramOrderTemplateVariable, string>>

const knownTemplateVariables = new Set<string>(TELEGRAM_TEMPLATE_VARIABLES.map(variable => variable.key))

export function getUnknownTelegramTemplateVariables(template: string) {
  const variables = [...template.matchAll(/\{([^{}]*)\}/g)].map(match => match[1].trim())
  return [...new Set(variables.filter(variable =>
    !/^[a-z][a-z0-9_]*$/i.test(variable) || !knownTemplateVariables.has(variable.toLowerCase())
  ))]
}

export function renderTelegramOrderTemplate(template: string, values: TelegramOrderTemplateValues) {
  return template.replace(/\{\s*([a-z][a-z0-9_]*)\s*\}/gi, (_placeholder, name: string) => {
    const key = name.toLowerCase() as TelegramOrderTemplateVariable
    if (!knownTemplateVariables.has(key)) return "—"
    return values[key] ?? "—"
  })
}

export function truncateOrderNotification(message: string) {
  const chars = Array.from(message)
  if (chars.length <= ORDER_NOTIFICATION_MAX_LENGTH) return message
  return chars.slice(0, ORDER_NOTIFICATION_MAX_LENGTH - 1).join("").replace(/[\uD800-\uDBFF]$/, "") + "…"
}

export const previewValues: TelegramOrderTemplateValues = {
  order_number: "STORE-261102-AB12CD34EF",
  customer_name: "Анастасия",
  phone: "+7 900 123-45-67",
  products: "• Филадельфия классическая × 2 — 1 280 ₽\n• Мисо-суп × 1 — 290 ₽",
  pickup_discount: "—",
  subtotal: "1 570 ₽",
  delivery_price: "250 ₽",
  total_price: "1 820 ₽",
  address: "ул. Ленина, 24, кв. 8",
  payment_method: "Перевод",
  fulfillment: "Доставка",
  comment: "Позвонить за 10 минут",
  distance: "3,4 км",
  out_of_zone: "Нет",
  preorder: "Да, 8 нояб. 2026 г., 18:00",
}
