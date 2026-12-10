// Библиотека проверки входных данных
import { z } from "zod"

// Правило: строка должна быть UUID (идентификатор)
const uuid = z.string().uuid()

// Общие лимиты корзины и оформления заказа
export const MAX_CART_ITEMS = 100
export const MAX_ITEM_QUANTITY = 99

// Схема заказа, приходящего с витрины
export const orderSchema = z.object({
  // Ключ идемпотентности: защищает от двойной отправки заказа
  idempotencyKey: uuid,
  expectedSubtotalCents: z.number().int().nonnegative().optional(),
  expectedDiscountCents: z.number().int().nonnegative().optional(),
  // Имя клиента: от 2 до 100 символов
  customerName: z.string().trim().min(2, "Укажите имя").max(100),
  // Телефон: 10–32 символа и допустимые символы
  phone: z.string().trim().min(10, "Укажите номер телефона").max(32).regex(/^[+\d][\d\s()\-]{8,30}$/, "Проверьте номер телефона"),
  // Способ получения: доставка или самовывоз
  fulfillment: z.enum(["DELIVERY", "PICKUP"]),
  // Способ оплаты: перевод или наличные
  paymentMethod: z.enum(["TRANSFER", "CASH"]),
  // Адрес доставки (необязателен при самовывозе)
  address: z.string().trim().max(400).optional().default(""),
  // Локальная дата и время предзаказа в часовом поясе ресторана
  scheduledDate: z.string().regex(/^(?:\d{4}-\d{2}-\d{2})?$/, "Проверьте дату предзаказа").optional().default(""),
  scheduledTime: z.string().regex(/^(?:(?:[01]\d|2[0-3]):[0-5]\d)?$/, "Проверьте время предзаказа").optional().default(""),
  // Комментарий клиента
  comment: z.string().trim().max(600).optional().default(""),
  // Снимок выбранных клиентом данных для зашифрованной cookie
  customerProfile: z.object({
    customerName: z.string().trim().max(100).optional(),
    phone: z.string().trim().max(32).optional(),
    address: z.string().trim().max(400).optional(),
    comment: z.string().trim().max(600).optional(),
    fulfillment: z.enum(["DELIVERY", "PICKUP"]).optional(),
  }).strict().optional(),
  // Скрытое поле-ловушка для ботов: у человека всегда пустое
  website: z.string().max(0).optional().default(""),
  // Список позиций заказа
  items: z.array(z.object({
    // Идентификатор блюда
    productId: uuid,
    // Количество: от 1 до MAX_ITEM_QUANTITY
    quantity: z.number().int().min(1).max(MAX_ITEM_QUANTITY),
    // strict запрещает лишние поля в позиции
  }).strict()).min(1, "Корзина пуста").max(MAX_CART_ITEMS, `В заказе может быть не более ${MAX_CART_ITEMS} позиций`),
  // Дополнительные проверки, зависящие от нескольких полей
}).superRefine((order, context) => {
  // Дата и время предзаказа должны передаваться вместе
  if (Boolean(order.scheduledDate) !== Boolean(order.scheduledTime)) {
    context.addIssue({ code: "custom", path: [order.scheduledDate ? "scheduledTime" : "scheduledDate"], message: "Укажите дату и время предзаказа" })
  }
  // Для доставки адрес обязателен
  if (order.fulfillment === "DELIVERY" && order.address.length < 6) {
    // Добавляем ошибку к полю адреса
    context.addIssue({ code: "custom", path: ["address"], message: "Укажите адрес доставки" })
  }
  // Доставка оплачивается только переводом
  if (order.fulfillment === "DELIVERY" && order.paymentMethod !== "TRANSFER") {
    // Добавляем ошибку к способу оплаты
    context.addIssue({ code: "custom", path: ["paymentMethod"], message: "Доставка оплачивается переводом" })
  }
})

// Схема формы товара в админке
export const productFormSchema = z.object({
  // Идентификатор (пусто при создании)
  id: z.string().uuid().optional().or(z.literal("")),
  // Название блюда
  name: z.string().trim().min(2, "Название должно содержать не менее 2 символов").max(120, "Название не должно превышать 120 символов"),
  // Короткое описание для карточки
  shortDescription: z.string().trim().max(240, "Короткое описание не должно превышать 240 символов").optional().default(""),
  // Полное описание
  description: z.string().trim().min(5, "Описание должно содержать не менее 5 символов").max(5000, "Описание не должно превышать 5000 символов"),
  // Состав
  ingredients: z.string().trim().max(2000, "Состав не должен превышать 2000 символов").optional().default(""),
  // Вес в граммах (целое число от 1 до 100000 или пусто)
  weightGrams: z.string().trim().refine(
    value => !value || (/^\d{1,6}$/.test(value) && Number(value) >= 1 && Number(value) <= 100000),
    "Укажите вес от 1 до 100000 г",
  ).optional().default(""),
  // Количество штук (целое число от 1 до 1000 или пусто)
  pieces: z.string().trim().refine(
    value => !value || (/^\d{1,4}$/.test(value) && Number(value) >= 1 && Number(value) <= 1000),
    "Укажите количество штук от 1 до 1000",
  ).optional().default(""),
  // Цена: до 8 цифр и 2 знаков копеек
  price: z.string().regex(/^\d{1,8}(?:[.,]\d{1,2})?$/, "Введите цену до копеек"),
  // Старая цена для скидки
  oldPrice: z.string().regex(/^(?:\d{1,8}(?:[.,]\d{1,2})?)?$/, "Введите старую цену до копеек").optional().default(""),
  // Категория блюда
  categoryId: z.string().uuid("Выберите существующую категорию"),
  // Статус: в продаже, нет в наличии или скрыт
  status: z.enum(["ACTIVE", "OUT_OF_STOCK", "HIDDEN"]),
  // Флажок «Новинка»
  isNew: z.string().optional().default(""),
  // Флажок «Популярное»
  isPopular: z.string().optional().default(""),
  // Флажок «Акция»
  isPromotion: z.string().optional().default(""),
  // Список изображений в виде JSON-строки
  images: z.string().optional().default("[]"),
})

// Список фотографий товара: до 8 локальных изображений. Пустой список допустим — витрина использует запасную обложку.
export const productImageListSchema = z.array(z.object({
  url: z.string()
    .regex(/^\/(?:uploads|images)\/[A-Za-z0-9._/-]+$/)
    .max(500)
    .refine(value => !value.includes(".."), "Недопустимый путь изображения"),
  alt: z.string().trim().min(1).max(180),
})).max(8).superRefine((images, context) => {
  const seen = new Set<string>()
  images.forEach((image, index) => {
    if (seen.has(image.url)) {
      context.addIssue({ code: "custom", path: [index, "url"], message: "Одно изображение нельзя добавить дважды." })
    }
    seen.add(image.url)
  })
})

// Схема формы категории
export const categoryFormSchema = z.object({
  // Идентификатор (пусто при создании)
  id: z.string().uuid().optional().or(z.literal("")),
  // Название категории
  name: z.string().trim().min(2).max(80),
  // Описание категории
  description: z.string().trim().max(1000).optional().default(""),
  // Адрес картинки категории
  imageUrl: z.string().trim().max(500).optional().default(""),
  // Порядок сортировки
  sortOrder: z.coerce.number().int().min(0).max(10000),
  // Флажок «Активна»
  isActive: z.string().optional().default(""),
})

// Схема формы входа
export const loginSchema = z.object({
  // Email администратора
  email: z.string().trim().email().max(254),
  // Пароль (минимум 1 символ — полноценная проверка выполняется по хешу)
  password: z.string().min(1).max(200),
})

// Схема запроса подсказок адреса
export const addressQuerySchema = z.object({
  // Текст адреса: от 3 до 200 символов
  query: z.string().trim().min(3).max(200),
})

// Схема цвета в формате #RRGGBB
export const hexColorSchema = z.string().regex(/^#[0-9a-fA-F]{6}$/)
