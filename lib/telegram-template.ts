export const TELEGRAM_TEMPLATE_MAX_LENGTH = 3500

export const DEFAULT_TELEGRAM_ORDER_TEMPLATE = `🍣 Новый заказ №{order_number}

👤 Клиент: {customer_name}
📞 Телефон: {phone}

📦 Товары:
{products}

💰 Стоимость товаров: {subtotal}
🚚 Доставка: {delivery_price}
💵 Итого: {total_price}

📍 Адрес: {address}
💳 Оплата: {payment_method}

💬 Комментарий: {comment}`

export const TELEGRAM_TEMPLATE_VARIABLES = [
  { key: "order_number", description: "Номер заказа." },
  { key: "customer_name", description: "Имя клиента." },
  { key: "phone", description: "Телефон клиента." },
  { key: "products", description: "Список товаров, количество и стоимость каждой позиции." },
  { key: "subtotal", description: "Стоимость товаров без доставки." },
  { key: "delivery_price", description: "Стоимость доставки; для самовывоза — 0 ₽." },
  { key: "total_price", description: "Итоговая сумма заказа." },
  { key: "address", description: "Адрес доставки; если он не нужен, будет показано «—»." },
  { key: "payment_method", description: "Способ оплаты: перевод или наличные." },
  { key: "fulfillment", description: "Способ получения: доставка или самовывоз." },
  { key: "comment", description: "Комментарий клиента; если его нет, будет показано «—»." },
  { key: "distance", description: "Расстояние доставки; если не рассчитано, будет показано «—»." },
  { key: "out_of_zone", description: "Отмечен ли адрес как находящийся вне обычной зоны доставки." },
] as const

export type TelegramOrderTemplateVariable = (typeof TELEGRAM_TEMPLATE_VARIABLES)[number]["key"]
export type TelegramOrderTemplateValues = Partial<Record<TelegramOrderTemplateVariable, string>>

export function renderTelegramOrderTemplate(template: string, values: TelegramOrderTemplateValues) {
  return template.replace(/\{([a-z][a-z0-9_]*)\}/gi, (placeholder, name: string) => {
    if (!Object.prototype.hasOwnProperty.call(values, name)) return placeholder
    return values[name as TelegramOrderTemplateVariable] ?? ""
  })
}
