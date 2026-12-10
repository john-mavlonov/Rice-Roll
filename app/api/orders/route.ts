// Криптографически стойкие случайные байты для номера заказа
import { randomBytes } from "node:crypto"
// Префикс нового заказа из текущего названия магазина
import { getOrderNumberPrefix } from "@/lib/brand"
// Хелпер для JSON-ответов
import { after, NextResponse } from "next/server"
// Prisma (для Decimal и ошибок) и тип Prisma под псевдонимом
import { Prisma, type Prisma as PrismaTypes } from "@prisma/client"
// Клиент базы и проверка, что база настроена
import { prisma, isDatabaseConfigured } from "@/lib/db"
// Схема проверки данных заказа
import { orderSchema } from "@/lib/schemas"
// Расстояние, геокодирование и тип ошибки Яндекса
import { distanceInKm, geocodeAddress, YandexApiError } from "@/lib/geo"
// Ключи Яндекса
import { getYandexGeocoderApiKey } from "@/lib/integrations"
// Перевод между рублями и копейками
import { formatPrice, fromCents, toCents } from "@/lib/format"
// Расчёт стоимости доставки
import { priceCart, quoteDelivery } from "@/lib/delivery"
import { persistCustomerDataProfile } from "@/lib/customer-data-cookie"
// Запись событий в журнал
import { logAppEvent } from "@/lib/app-logger"
// Ограничение частоты запросов
import { consumeRateLimit, getClientAddress } from "@/lib/rate-limit"
// Определение, открыт ли ресторан сейчас
import { getRestaurantStatus, resolvePreorderDateTime } from "@/lib/schedule"
// Отправка заказа в Telegram
import { dispatchNotifications, orderRecipients } from "@/lib/order-notifications"

// Нужен Node.js (работа с базой и crypto)
export const runtime = "nodejs"
// Маршрут всегда выполняется заново
export const dynamic = "force-dynamic"

// Заказ загружается вместе с позициями, отсортированными по названию
const orderWithItems = { items: { orderBy: { productName: "asc" as const } } }
// Тип сохранённого заказа с позициями
type SavedOrder = PrismaTypes.OrderGetPayload<{ include: typeof orderWithItems }>

// Генерирует читаемый номер заказа с префиксом текущей компании
function newOrderNumber(storeName: string) {
  const date = new Date().toISOString().slice(2, 10).replaceAll("-", "")
  return `${getOrderNumberPrefix(storeName)}-${date}-${randomBytes(5).toString("hex").toUpperCase()}`
}

// Единый формат ответа с ошибкой
function errorResponse(message: string, status: number) {
  // JSON с текстом ошибки и запретом кэширования
  return NextResponse.json({ error: message }, { status, headers: { "Cache-Control": "no-store" } })
}

// POST /api/orders — приём и сохранение нового заказа
export async function POST(request: Request) {
  // Запоминаем время старта для журнала
  const startedAt = Date.now()
  // Определяем адрес клиента
  const clientAddress = getClientAddress(request.headers)
  // Не более 8 заказов за 15 минут с одного адреса
  const limit = consumeRateLimit(`orders:${clientAddress}`, 8, 15 * 60_000)
  // Если лимит превышен
  if (!limit.allowed) {
    // Записываем событие
    await logAppEvent({ level: "WARN", category: "orders", event: "order.rate_limited", message: "Order submission was rate limited.", route: "/api/orders", statusCode: 429 })
    // Отвечаем 429
    return errorResponse("Слишком много попыток. Пожалуйста, попробуйте позже.", 429)
  }
  // Без базы заказ сохранить нельзя
  if (!isDatabaseConfigured()) {
    // Записываем ошибку
    await logAppEvent({ level: "ERROR", category: "database", event: "order.database_unconfigured", message: "Order submission was blocked because the database URL is missing.", route: "/api/orders", statusCode: 503 })
    // Отвечаем 503
    return errorResponse("Оформление заказов временно недоступно: проверьте подключение SQLite.", 503)
  }

  // Тело запроса
  let body: unknown
  // Читаем JSON
  try {
    // Разбираем тело запроса
    body = await request.json()
  } catch {
    // Записываем предупреждение
    await logAppEvent({ level: "WARN", category: "orders", event: "order.invalid_json", message: "Order request body was not valid JSON.", route: "/api/orders", statusCode: 400 })
    // Отвечаем 400
    return errorResponse("Некорректные данные заказа.", 400)
  }
  // Проверяем структуру и значения заказа схемой Zod
  const parsed = orderSchema.safeParse(body)
  // Если проверка не пройдена
  if (!parsed.success) {
    // Записываем событие (только число ошибок, без данных клиента)
    await logAppEvent({ level: "WARN", category: "orders", event: "order.validation_failed", message: "Order request did not pass input validation.", route: "/api/orders", statusCode: 400, metadata: { issueCount: parsed.error.issues.length } })
    // Возвращаем первую ошибку
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Проверьте данные заказа." }, { status: 400 })
  }
  // Проверенные данные
  const input = parsed.data
  // Скрытое поле-ловушка для ботов: если заполнено, молча «принимаем» и ничего не сохраняем
  if (input.website) return NextResponse.json({ ok: true }, { status: 202 })
  if (input.customerProfile) await persistCustomerDataProfile(input.customerProfile)

  // Основная логика создания заказа
  try {
    // Защита от дублей: если заказ с таким ключом уже есть — возвращаем его
    const existing = await prisma.order.findUnique({ where: { idempotencyKey: input.idempotencyKey }, select: { orderNumber: true, total: true, outOfZone: true, addressVerificationStatus: true, scheduledFor: true } })
    // Возвращаем ранее созданный заказ
    if (existing) return NextResponse.json({ orderNumber: existing.orderNumber, total: existing.total.toString(), outOfZone: existing.outOfZone, addressVerificationStatus: existing.addressVerificationStatus, scheduledFor: existing.scheduledFor?.toISOString() ?? null })

    // Параллельно загружаем настройки магазина, доставки и график работы
    const [settings, delivery, workingHours] = await Promise.all([
      // Настройки магазина
      prisma.storeSettings.findUnique({ where: { id: "default" } }),
      // Настройки доставки
      prisma.deliverySettings.findUnique({ where: { id: "default" } }),
      // График работы
      prisma.workingHours.findMany({ orderBy: { weekday: "asc" } }),
    ])
    // Без настроек заказ принять нельзя
    if (!settings || !delivery) return errorResponse("Настройки ресторана ещё не заполнены.", 503)
    // Определяем, открыт ли ресторан сейчас
    const status = getRestaurantStatus({ acceptingOrders: settings.acceptingOrders, timeZone: settings.timeZone }, workingHours)
    const hasPreorderSelection = Boolean(input.scheduledDate && input.scheduledTime)
    let scheduledFor: Date | null = null
    if (hasPreorderSelection) {
      if (!settings.preordersEnabled || !settings.acceptingOrders) return errorResponse("Предзаказы сейчас недоступны.", 409)
      const minimumLeadTimeMinutes = input.fulfillment === "DELIVERY" ? settings.deliveryPreorderLeadMinutes : settings.pickupPreorderLeadMinutes
      scheduledFor = resolvePreorderDateTime(input.scheduledDate, input.scheduledTime, settings.timeZone, workingHours, settings.preorderIntervalMinutes, minimumLeadTimeMinutes)
      if (!scheduledFor) return errorResponse(`Выберите дату и время в графике работы ресторана и не раньше чем через ${minimumLeadTimeMinutes} мин.`, 400)
    }
    // Когда ресторан закрыт по графику, разрешаем заказ только как предзаказ
    if (!status.isOpen && !scheduledFor) return errorResponse(status.label, 409)
    // Самовывоз должен быть включён
    if (input.fulfillment === "PICKUP" && !delivery.pickupEnabled) return errorResponse("Самовывоз сейчас недоступен.", 409)
    // Доставка должна быть включена
    if (input.fulfillment === "DELIVERY" && !delivery.deliveryEnabled) return errorResponse("Доставка сейчас недоступна.", 409)
    // Для доставки возможна только оплата переводом
    if (input.fulfillment === "DELIVERY" && input.paymentMethod !== "TRANSFER") return errorResponse("Для доставки доступна оплата переводом.", 400)

    // Объединяем одинаковые товары, суммируя количество
    const uniqueItems = new Map<string, number>()
    // Проходим по позициям корзины
    for (const item of input.items) uniqueItems.set(item.productId, (uniqueItems.get(item.productId) ?? 0) + item.quantity)
    // Одной позиции не может быть больше 50 штук
    if ([...uniqueItems.values()].some((quantity) => quantity > 50)) return errorResponse("Количество одной позиции не может превышать 50.", 400)

    // Список идентификаторов товаров
    const productIds = [...uniqueItems.keys()]
    // Загружаем товары из базы: цены берутся только отсюда, а не от клиента
    const products = await prisma.product.findMany({
      // Только доступные товары
      where: { id: { in: productIds }, status: "ACTIVE" },
      // Первое фото для сохранения в заказе
      include: { images: { orderBy: { sortOrder: "asc" }, take: 1 } },
    })
    // Если какого-то товара нет или он скрыт — просим обновить корзину
    if (products.length !== productIds.length) return errorResponse("Некоторые блюда больше недоступны. Обновите меню и корзину.", 409)

    // Сумма товаров в копейках (чтобы избежать ошибок округления)
    const { subtotalCents, discountCents } = priceCart(
      products.map(product => ({ ...product, quantity: uniqueItems.get(product.id)! })),
      input.fulfillment === "PICKUP" ? delivery.pickupDiscountPercent : 0,
    )
    if ((input.expectedSubtotalCents !== undefined && input.expectedSubtotalCents !== subtotalCents) ||
        (input.expectedDiscountCents !== undefined && input.expectedDiscountCents !== discountCents)) {
      return errorResponse("Цены или скидка изменились. Проверьте обновлённый итог и подтвердите заказ.", 409)
    }
    // Расстояние до клиента (если удалось определить)
    let distanceKm: number | null = null
    // Вне зоны доставки ли адрес
    let outOfZone = false
    // Стоимость доставки в копейках
    let feeCents = 0
    // Адрес, который сохраним в заказе
    let savedAddress: string | null = null
    // Статус проверки адреса
    let addressVerificationStatus = "NOT_REQUIRED"
    if (input.fulfillment === "DELIVERY") {
      savedAddress = input.address
      addressVerificationStatus = "MANUAL_REVIEW"
      const apiKey = await getYandexGeocoderApiKey()
      const hasRestaurantCoordinates = delivery.latitude !== null && delivery.longitude !== null

      if (!apiKey || !hasRestaurantCoordinates) {
        const reason = !apiKey ? "missing_api_key" : "restaurant_coordinates_missing"
        await logAppEvent({ level: "WARN", category: "orders", event: "order.address_manual_review", message: "Delivery order accepted without automatic zone verification.", route: "/api/orders", statusCode: 200, durationMs: Date.now() - startedAt, metadata: { reason, hasRestaurantCoordinates } })
      } else {
        try {
          const destination = await geocodeAddress(input.address, apiKey)
          if (destination) {
            distanceKm = distanceInKm({ latitude: delivery.latitude!, longitude: delivery.longitude! }, destination)
            const quote = quoteDelivery({
              distanceKm,
              radiusKm: delivery.radiusKm.toString(),
              deliveryFee: delivery.deliveryFee.toString(),
              subtotalCents,
              minimumOrder: delivery.minimumOrder.toString(),
              minimumDeliveryOrder: delivery.minimumDeliveryOrder.toString(),
              freeDeliveryThresholdEnabled: delivery.freeDeliveryThresholdEnabled,
            })
            if (quote.belowMinimumDeliveryOrder) {
              await logAppEvent({ level: "WARN", category: "orders", event: "order.minimum_delivery_order_not_met", message: "Delivery order was blocked because the subtotal was below the configured minimum within the delivery zone.", route: "/api/orders", statusCode: 409, metadata: { subtotalCents, minimumDeliveryOrderCents: toCents(delivery.minimumDeliveryOrder.toString()) } })
              return errorResponse(`Для доставки внутри зоны минимальная сумма заказа — ${formatPrice(delivery.minimumDeliveryOrder.toString())}. Добавьте в заказ товаров ещё на ${formatPrice(fromCents(quote.remainingToMinimumCents))} или выберите самовывоз.`, 409)
            }
            outOfZone = !quote.inZone
            feeCents = quote.feeCents
            addressVerificationStatus = "VERIFIED"
            await logAppEvent({ level: "INFO", category: "orders", event: "order.address_verified", message: "Delivery address was checked against the restaurant zone.", route: "/api/orders", statusCode: 200, durationMs: Date.now() - startedAt, metadata: { outOfZone, freeDeliveryByThreshold: quote.freeDeliveryByThreshold, deliveryFeeCents: quote.feeCents } })
          } else {
            await logAppEvent({ level: "WARN", category: "orders", event: "order.address_manual_review", message: "Geocoder returned no coordinates; delivery order accepted for manual review.", route: "/api/orders", statusCode: 200, durationMs: Date.now() - startedAt, metadata: { reason: "address_unresolved" } })
          }
        } catch (error) {
          await logAppEvent({ level: "WARN", category: "orders", event: "order.address_manual_review", message: "Geocoder was unavailable; delivery order accepted for manual review.", route: "/api/orders", statusCode: error instanceof YandexApiError ? error.statusCode : 503, durationMs: Date.now() - startedAt, metadata: { provider: "yandex_geocoder", reason: error instanceof YandexApiError ? error.code : "unknown_error" } })
        }
      }

      if (addressVerificationStatus === "MANUAL_REVIEW") {
        const fallbackQuote = quoteDelivery({
          distanceKm: 0,
          radiusKm: delivery.radiusKm.toString(),
          deliveryFee: delivery.deliveryFee.toString(),
          subtotalCents,
          minimumOrder: delivery.minimumOrder.toString(),
          minimumDeliveryOrder: delivery.minimumDeliveryOrder.toString(),
          freeDeliveryThresholdEnabled: delivery.freeDeliveryThresholdEnabled,
        })
        if (fallbackQuote.belowMinimumDeliveryOrder) {
          await logAppEvent({ level: "WARN", category: "orders", event: "order.minimum_delivery_order_not_met", message: "Delivery order was blocked because the subtotal was below the configured minimum during manual review.", route: "/api/orders", statusCode: 409, metadata: { subtotalCents, minimumDeliveryOrderCents: toCents(delivery.minimumDeliveryOrder.toString()) } })
          return errorResponse(`Для доставки минимальная сумма заказа — ${formatPrice(delivery.minimumDeliveryOrder.toString())}. Добавьте в заказ товаров ещё на ${formatPrice(fromCents(fallbackQuote.remainingToMinimumCents))} или выберите самовывоз.`, 409)
        }
        feeCents = fallbackQuote.feeCents
      }
    }

    // Итого: товары минус скидка плюс доставка (в копейках)
    const totalCents = subtotalCents - discountCents + feeCents
    // Данные для создания заказа
    const orderData = {
      // Уникальный номер заказа
      orderNumber: newOrderNumber(settings.name),
      // Ключ идемпотентности от клиента
      idempotencyKey: input.idempotencyKey,
      // Доставка или самовывоз
      fulfillment: input.fulfillment,
      // Для доставки всегда перевод
      paymentMethod: input.fulfillment === "DELIVERY" ? "TRANSFER" as const : input.paymentMethod,
      // Имя клиента
      customerName: input.customerName,
      // Телефон клиента
      phone: input.phone,
      // Адрес доставки
      address: savedAddress,
      // Расстояние с двумя знаками после запятой
      distanceKm: distanceKm === null ? null : new Prisma.Decimal(distanceKm.toFixed(2)),
      // Вне зоны ли доставка
      outOfZone,
      // Статус проверки адреса
      addressVerificationStatus,
      // Сумма товаров в рублях до скидки
      subtotal: new Prisma.Decimal(fromCents(subtotalCents)),
      // Скидка в рублях
      discountAmount: new Prisma.Decimal(fromCents(discountCents)),
      // Стоимость доставки в рублях
      deliveryFee: new Prisma.Decimal(fromCents(feeCents)),
      // Итого в рублях
      total: new Prisma.Decimal(fromCents(totalCents)),
      // Комментарий клиента
      comment: input.comment || null,
      // Запрошенное время получения (в UTC) или null для обычного заказа
      scheduledFor,
      // Позиции заказа создаются вместе с ним
      items: {
        create: products.map((product) => {
          // Количество этой позиции
          const quantity = uniqueItems.get(product.id) ?? 0
          // Цена за штуку в копейках на момент заказа
          const unitPriceCents = toCents(product.price)
          // Данные позиции (название и цена копируются, чтобы заказ не менялся при правке меню)
          return {
            // Ссылка на товар
            productId: product.id,
            // Название на момент заказа
            productName: product.name,
            // Фото на момент заказа
            imageUrl: product.images[0]?.url ?? null,
            // Цена за штуку
            unitPrice: new Prisma.Decimal(fromCents(unitPriceCents)),
            // Количество
            quantity,
            // Сумма по позиции
            lineTotal: new Prisma.Decimal(fromCents(unitPriceCents * quantity)),
          }
        }),
      },
    }

    // Сохранённый заказ
    let order: SavedOrder
    // Сохраняем в базу
    try {
      // Создаём заказ вместе с позициями
      order = await prisma.$transaction(async tx => {
        const recipients = await orderRecipients(tx)
        return tx.order.create({ data: { ...orderData, deliveries: { create: recipients } }, include: orderWithItems })
      })
    } catch (error) {
      // P2002 — нарушение уникальности: параллельный дубль того же заказа
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
        // Находим уже созданный заказ
        const duplicate = await prisma.order.findUnique({ where: { idempotencyKey: input.idempotencyKey }, select: { orderNumber: true, total: true, outOfZone: true, addressVerificationStatus: true, scheduledFor: true } })
        // Возвращаем его вместо ошибки
        if (duplicate) return NextResponse.json({ orderNumber: duplicate.orderNumber, total: duplicate.total.toString(), outOfZone: duplicate.outOfZone, addressVerificationStatus: duplicate.addressVerificationStatus, scheduledFor: duplicate.scheduledFor?.toISOString() ?? null }, { headers: { "Cache-Control": "no-store" } })
      }
      // Остальные ошибки обрабатываются внешним catch
      throw error
    }

    // Записываем создание заказа (без персональных данных)
    await logAppEvent({ level: "INFO", category: "orders", event: "order.created", message: "Order was saved.", route: "/api/orders", statusCode: 201, durationMs: Date.now() - startedAt, metadata: { fulfillment: order.fulfillment, itemCount: order.items.length, verificationStatus: order.addressVerificationStatus } })

    after(() => dispatchNotifications(order.id))

    // Возвращаем клиенту номер и сумму заказа
    return NextResponse.json({ orderNumber: order.orderNumber, total: order.total.toString(), outOfZone: order.outOfZone, addressVerificationStatus: order.addressVerificationStatus, scheduledFor: order.scheduledFor?.toISOString() ?? null }, { status: 201, headers: { "Cache-Control": "no-store" } })
  } catch (error) {
    // Непредвиденная ошибка сервера
    await logAppEvent({ level: "ERROR", category: "orders", event: "order.create_failed", message: "Order could not be completed due to a server error.", route: "/api/orders", statusCode: 500, durationMs: Date.now() - startedAt, metadata: { errorType: error instanceof Error ? error.name : "UnknownError" } })
    // Отвечаем 500 без технических подробностей
    return errorResponse("Не удалось сохранить заказ. Проверьте настройки базы данных и попробуйте ещё раз.", 500)
  }
}
