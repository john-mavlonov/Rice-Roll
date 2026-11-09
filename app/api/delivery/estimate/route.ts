// Хелпер для JSON-ответов
import { NextResponse } from "next/server"
// Настройки магазина и доставки
import { getStoreContext } from "@/lib/storefront"
// Расстояние, геокодирование и тип ошибки Яндекса
import { distanceInKm, geocodeAddress, YandexApiError } from "@/lib/geo"
// Ключи Яндекса
import { getYandexGeocoderApiKey } from "@/lib/integrations"
// Запись событий в журнал
import { logAppEvent } from "@/lib/app-logger"
// Расчёт стоимости доставки
import { quoteDelivery } from "@/lib/delivery"
// Перевод копеек в рубли
import { fromCents } from "@/lib/format"
// Ограничение частоты запросов
import { consumeRateLimit, getClientAddress } from "@/lib/rate-limit"

// Маршрут всегда выполняется заново
export const dynamic = "force-dynamic"

// Заголовки: ответы не кэшируются
const noStore = { "Cache-Control": "no-store" }

// GET /api/delivery/estimate?address=... — расчёт доставки по адресу
export async function GET(request: Request) {
  // Запоминаем время старта
  const startedAt = Date.now()
  // Не более 18 проверок в минуту с одного адреса
  const limit = consumeRateLimit(`estimate:${getClientAddress(request.headers)}`, 18, 60_000)
  // Если лимит превышен
  if (!limit.allowed) {
    // Записываем событие
    await logAppEvent({ level: "WARN", category: "geo", event: "delivery.estimate.rate_limited", message: "Address estimate request was rate limited.", route: "/api/delivery/estimate", statusCode: 429 })
    // Отвечаем 429
    return NextResponse.json({ configured: false, error: "Слишком много проверок адреса. Повторите позже." }, { status: 429, headers: noStore })
  }
  // Адрес и сумма корзины нужны для предварительного расчёта
  const url = new URL(request.url)
  const address = url.searchParams.get("address")?.trim() ?? ""
  const requestedSubtotalCents = Number(url.searchParams.get("subtotalCents") ?? 0)
  const subtotalCents = Number.isSafeInteger(requestedSubtotalCents) && requestedSubtotalCents >= 0 ? Math.min(requestedSubtotalCents, 1_000_000_000) : 0
  // Адрес должен быть от 6 до 400 символов
  if (address.length < 6 || address.length > 400) return NextResponse.json({ configured: false, error: "Укажите адрес доставки." }, { status: 400, headers: noStore })

  // Загружаем настройки магазина
  const context = await getStoreContext()
  // Если база недоступна
  if (!context.databaseReady) {
    // Записываем ошибку
    await logAppEvent({ level: "ERROR", category: "database", event: "delivery.estimate.database_unavailable", message: "Delivery settings could not be loaded for an address estimate.", route: "/api/delivery/estimate", statusCode: 503 })
    // Отвечаем 503
    return NextResponse.json({ databaseReady: false, configured: false, error: "База данных пока недоступна." }, { status: 503, headers: noStore })
  }

  // Ключ Яндекса
  const apiKey = await getYandexGeocoderApiKey()
  // Заданы ли координаты ресторана
  const hasRestaurantCoordinates = context.delivery.latitude !== null && context.delivery.longitude !== null
  // Без ключа или координат автоматический расчёт невозможен
  if (!apiKey || !hasRestaurantCoordinates) {
    // Причина для журнала
    const reason = !apiKey ? "missing_api_key" : "restaurant_coordinates_missing"
    // Записываем предупреждение
    await logAppEvent({ level: "WARN", category: "geo", event: "delivery.estimate.manual_review", message: "Address distance cannot be verified automatically; checkout remains available for manual review.", route: "/api/delivery/estimate", statusCode: 200, metadata: { reason, hasRestaurantCoordinates } })
    // Заказ всё равно можно оформить — менеджер проверит вручную
    return NextResponse.json({ databaseReady: true, configured: false, error: "Не удалось определить зону автоматически. Сотрудник проверит адрес при подтверждении заказа." }, { status: 200, headers: noStore })
  }

  // Считаем расстояние
  try {
    // Переводим адрес клиента в координаты
    const destination = await geocodeAddress(address, apiKey)
    // Если координаты не найдены
    if (!destination) {
      // Записываем предупреждение
      await logAppEvent({ level: "WARN", category: "geo", event: "delivery.estimate.address_unresolved", message: "Yandex returned no coordinates for the entered address; the order can be reviewed manually.", route: "/api/delivery/estimate", statusCode: 200, durationMs: Date.now() - startedAt })
      // Заказ можно оформить с ручной проверкой
      return NextResponse.json({ databaseReady: true, configured: false, error: "Адрес не удалось проверить автоматически. Заказ можно оформить — менеджер уточнит детали." }, { status: 200, headers: noStore })
    }
    // Расстояние от ресторана до клиента
    const distanceKm = distanceInKm({ latitude: context.delivery.latitude!, longitude: context.delivery.longitude! }, destination)
    // Тариф фиксированный внутри зоны; вне зоны покупатель заказывает курьера сам.
    const radiusKm = Number(context.delivery.radiusKm)
    const quote = quoteDelivery({
      distanceKm,
      radiusKm,
      deliveryFee: context.delivery.deliveryFee,
      subtotalCents,
      minimumOrder: context.delivery.minimumOrder,
      minimumDeliveryOrder: context.delivery.minimumDeliveryOrder,
      freeDeliveryThresholdEnabled: context.delivery.freeDeliveryThresholdEnabled,
    })
    await logAppEvent({ level: "INFO", category: "geo", event: "delivery.estimate.completed", message: "Delivery address was checked against the restaurant zone.", route: "/api/delivery/estimate", statusCode: 200, durationMs: Date.now() - startedAt, metadata: { outOfZone: !quote.inZone, deliveryFeeCents: quote.feeCents } })
    return NextResponse.json({
      databaseReady: true,
      configured: true,
      distanceKm: Number(distanceKm.toFixed(2)),
      radiusKm,
      outOfZone: !quote.inZone,
      freeDeliveryByThreshold: quote.freeDeliveryByThreshold,
      remainingToFree: fromCents(quote.remainingToFreeCents),
      minimumDeliveryOrder: context.delivery.minimumDeliveryOrder,
      belowMinimumDeliveryOrder: quote.belowMinimumDeliveryOrder,
      remainingToMinimum: fromCents(quote.remainingToMinimumCents),
      deliveryFee: fromCents(quote.feeCents),
    }, { headers: noStore })
  } catch (error) {
    const statusCode = error instanceof YandexApiError ? error.statusCode : 503
    await logAppEvent({ level: "WARN", category: "geo", event: "delivery.estimate.manual_review", message: "Delivery zone could not be verified automatically.", route: "/api/delivery/estimate", statusCode, durationMs: Date.now() - startedAt, metadata: { provider: "yandex_geocoder", errorType: error instanceof Error ? error.name : "UnknownError", errorCode: error instanceof YandexApiError ? error.code : "unknown_error" } })
    return NextResponse.json({ databaseReady: true, configured: false, error: "Автоматическая проверка зоны временно недоступна. Сотрудник уточнит адрес." }, { status: 200, headers: noStore })
  }
}
