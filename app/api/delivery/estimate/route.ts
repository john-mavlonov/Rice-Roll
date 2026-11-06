// Хелпер для JSON-ответов
import { NextResponse } from "next/server"
// Настройки магазина и доставки
import { getStoreContext } from "@/lib/storefront"
// Расстояние, геокодирование и тип ошибки Яндекса
import { distanceInKm, geocodeAddress, YandexApiError } from "@/lib/geo"
// Ключи Яндекса
import { getYandexGeocoderApiKey, getYandexGoOAuthToken } from "@/lib/integrations"
// Запись событий в журнал
import { logAppEvent } from "@/lib/app-logger"
// Расчёт стоимости доставки
import { quoteDelivery, quoteYandexGoDelivery } from "@/lib/delivery"
import { requestYandexGoPrice, YandexGoApiError } from "@/lib/yandex-go"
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
    return NextResponse.json({ databaseReady: true, configured: false, error: "Автоматическая проверка адреса недоступна. Заказ можно оформить — менеджер уточнит доставку." }, { status: 200, headers: noStore })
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
    // Радиус базовой зоны
    const radiusKm = Number(context.delivery.radiusKm)
    if (context.delivery.calculationMode === "YANDEX_GO") {
      const baseQuote = quoteYandexGoDelivery({
        distanceKm,
        radiusKm,
        providerFeeCents: 0,
        subtotalCents,
        pricingMode: context.delivery.yandexGoPricingMode as "PASS_THROUGH" | "PERCENT_SUBSIDY",
        subsidyPercent: context.delivery.yandexGoSubsidyPercent,
        subsidyMinimumOrder: context.delivery.yandexGoSubsidyMinimumOrder,
      })
      if (baseQuote.inZone) {
        await logAppEvent({ level: "INFO", category: "geo", event: "delivery.estimate.completed", message: "Address is inside the free delivery zone.", route: "/api/delivery/estimate", statusCode: 200, durationMs: Date.now() - startedAt, metadata: { provider: "yandex_go", outOfZone: false } })
        return NextResponse.json({ databaseReady: true, configured: true, calculationMode: "YANDEX_GO", distanceKm: Number(distanceKm.toFixed(2)), radiusKm, outOfZone: false, freeDeliveryByZone: true, providerFee: "0.00", storeSubsidy: "0.00", deliveryFee: "0.00" }, { headers: noStore })
      }

      const yandexGoToken = await getYandexGoOAuthToken()
      if (!yandexGoToken) throw new YandexGoApiError("missing_token")
      const apiQuote = await requestYandexGoPrice({
        token: yandexGoToken,
        delivery: context.delivery,
        origin: { latitude: context.delivery.latitude!, longitude: context.delivery.longitude! },
        destination,
        pickupAddress: context.delivery.restaurantAddress,
        dropoffAddress: address,
      })
      const quote = quoteYandexGoDelivery({
        distanceKm,
        radiusKm,
        providerFeeCents: apiQuote.priceCents,
        subtotalCents,
        pricingMode: context.delivery.yandexGoPricingMode as "PASS_THROUGH" | "PERCENT_SUBSIDY",
        subsidyPercent: context.delivery.yandexGoSubsidyPercent,
        subsidyMinimumOrder: context.delivery.yandexGoSubsidyMinimumOrder,
      })
      await logAppEvent({ level: "INFO", category: "geo", event: "delivery.estimate.completed", message: "Yandex Go returned a price estimate.", route: "/api/delivery/estimate", statusCode: 200, durationMs: Date.now() - startedAt, metadata: { provider: "yandex_go", outOfZone: true, providerFeeCents: quote.providerFeeCents, storeSubsidyCents: quote.storeSubsidyCents, deliveryFeeCents: quote.feeCents } })
      return NextResponse.json({
        databaseReady: true,
        configured: true,
        calculationMode: "YANDEX_GO",
        distanceKm: Number(distanceKm.toFixed(2)),
        radiusKm,
        outOfZone: true,
        freeDeliveryByZone: false,
        providerFee: fromCents(quote.providerFeeCents),
        storeSubsidy: fromCents(quote.storeSubsidyCents),
        subsidyPercent: context.delivery.yandexGoPricingMode === "PERCENT_SUBSIDY" ? context.delivery.yandexGoSubsidyPercent : 0,
        deliveryFee: fromCents(quote.feeCents),
        eta: apiQuote.eta,
      }, { headers: noStore })
    }

    const quote = quoteDelivery({ distanceKm, radiusKm, extraKmFee: context.delivery.extraKmFee, subtotalCents, minimumOrder: context.delivery.minimumOrder, deliveryPerKmEnabled: context.delivery.deliveryPerKmEnabled, freeDeliveryThresholdEnabled: context.delivery.freeDeliveryThresholdEnabled })
    await logAppEvent({ level: "INFO", category: "geo", event: "delivery.estimate.completed", message: "Yandex returned a delivery distance estimate.", route: "/api/delivery/estimate", statusCode: 200, durationMs: Date.now() - startedAt, metadata: { outOfZone: !quote.inZone, extraKm: quote.extraKm } })
    return NextResponse.json({
      databaseReady: true,
      configured: true,
      calculationMode: "DISTANCE",
      distanceKm: Number(distanceKm.toFixed(2)),
      radiusKm,
      outOfZone: !quote.inZone,
      extraKm: quote.extraKm,
      chargedKm: quote.chargedKm,
      freeDeliveryByThreshold: quote.freeDeliveryByThreshold,
      remainingToFree: fromCents(quote.remainingToFreeCents),
      deliveryFee: fromCents(quote.feeCents),
      providerFee: fromCents(quote.feeCents),
      storeSubsidy: "0.00",
    }, { headers: noStore })
  } catch (error) {
    // Записываем предупреждение
    const statusCode = error instanceof YandexGoApiError ? error.statusCode : error instanceof YandexApiError ? error.statusCode : 503
    const provider = error instanceof YandexGoApiError ? "yandex_go" : "yandex"
    await logAppEvent({ level: "WARN", category: "geo", event: "delivery.estimate.manual_review", message: "Delivery price could not be verified automatically.", route: "/api/delivery/estimate", statusCode, durationMs: Date.now() - startedAt, metadata: { provider, errorType: error instanceof Error ? error.name : "UnknownError", errorCode: error instanceof YandexGoApiError ? error.code : error instanceof YandexApiError ? error.code : "unknown_error" } })
    const message = context.delivery.calculationMode === "YANDEX_GO"
      ? "Не удалось получить тариф Яндекс Go. Проверьте адрес или попробуйте ещё раз."
      : "Автоматическая проверка адреса временно недоступна. Заказ можно оформить — менеджер уточнит доставку."
    return NextResponse.json({ databaseReady: true, configured: false, error: message }, { status: 200, headers: noStore })
  }
}
