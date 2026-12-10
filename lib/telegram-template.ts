// Максимальная длина шаблона сообщения (лимит Telegram — 4096, оставляем запас)
export const TELEGRAM_TEMPLATE_MAX_LENGTH = 3500

// Шаблон сообщения о новом заказе по умолчанию; {переменные} подставляются при отправке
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

// Список переменных, доступных в шаблоне (показывается подсказкой в админке)
export const TELEGRAM_TEMPLATE_VARIABLES = [
  // Номер заказа
  { key: "order_number", description: "Номер заказа." },
  // Имя клиента
  { key: "customer_name", description: "Имя клиента." },
  // Телефон клиента
  { key: "phone", description: "Телефон клиента." },
  // Состав заказа
  { key: "products", description: "Список товаров, количество и стоимость каждой позиции." },
  // Сумма товаров до скидки
  { key: "subtotal", description: "Стоимость товаров до применения скидки, без доставки." },
  // Скидка при самовывозе
  { key: "pickup_discount", description: "Размер скидки при самовывозе; если скидки нет, будет показано «—»." },
  // Стоимость доставки
  { key: "delivery_price", description: "Стоимость доставки; для самовывоза — 0 ₽." },
  // Итоговая сумма
  { key: "total_price", description: "Итоговая сумма заказа." },
  // Адрес доставки
  { key: "address", description: "Адрес доставки; если он не нужен, будет показано «—»." },
  // Способ оплаты
  { key: "payment_method", description: "Способ оплаты: перевод или наличные." },
  // Способ получения
  { key: "fulfillment", description: "Способ получения: доставка или самовывоз." },
  // Комментарий клиента
  { key: "comment", description: "Комментарий клиента; если его нет, будет показано «—»." },
  // Расстояние доставки
  { key: "distance", description: "Расстояние доставки; если не рассчитано, будет показано «—»." },
  // Признак адреса вне зоны
  { key: "out_of_zone", description: "Отмечен ли адрес как находящийся вне обычной зоны доставки." },
  // Предзаказ и запрошенное время получения
  { key: "preorder", description: "«Нет» для обычного заказа или «Да, дата и время» для предзаказа." },
] as const

// Тип: допустимые имена переменных шаблона
export type TelegramOrderTemplateVariable = (typeof TELEGRAM_TEMPLATE_VARIABLES)[number]["key"]
// Тип: набор значений для подстановки (не все переменные обязательны)
export type TelegramOrderTemplateValues = Partial<Record<TelegramOrderTemplateVariable, string>>

// Подставляет значения вместо {переменных} в шаблоне
export function renderTelegramOrderTemplate(template: string, values: TelegramOrderTemplateValues) {
  // Ищем все конструкции вида {name} и заменяем их
  return template.replace(/\{([a-z][a-z0-9_]*)\}/gi, (placeholder, name: string) => {
    // Неизвестные переменные оставляем в тексте как есть
    if (!Object.prototype.hasOwnProperty.call(values, name)) return placeholder
    // Для известных подставляем значение (пустую строку, если его нет)
    return values[name as TelegramOrderTemplateVariable] ?? ""
  })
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
