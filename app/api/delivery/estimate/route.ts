import { NextResponse } from "next/server"
import { getStoreContext } from "@/lib/storefront"
import { distanceInKm, geocodeAddress, YandexApiError } from "@/lib/geo"
import { getYandexGeocoderApiKey } from "@/lib/integrations"
import { logAppEvent } from "@/lib/app-logger"
import { quoteDelivery } from "@/lib/delivery"
import { fromCents } from "@/lib/format"
import { consumeRateLimit, getClientAddress } from "@/lib/rate-limit"

export const dynamic = "force-dynamic"

const noStore = { "Cache-Control": "no-store" }

export async function GET(request: Request) {
  const startedAt = Date.now()
  const limit = consumeRateLimit(`estimate:${getClientAddress(request.headers)}`, 18, 60_000)
  if (!limit.allowed) {
    await logAppEvent({ level: "WARN", category: "geo", event: "delivery.estimate.rate_limited", message: "Address estimate request was rate limited.", route: "/api/delivery/estimate", statusCode: 429 })
    return NextResponse.json({ configured: false, error: "Слишком много проверок адреса. Повторите позже." }, { status: 429, headers: noStore })
  }
  const address = new URL(request.url).searchParams.get("address")?.trim() ?? ""
  if (address.length < 6 || address.length > 400) return NextResponse.json({ configured: false, error: "Укажите адрес доставки." }, { status: 400, headers: noStore })

  const context = await getStoreContext()
  if (!context.databaseReady) {
    await logAppEvent({ level: "ERROR", category: "database", event: "delivery.estimate.database_unavailable", message: "Delivery settings could not be loaded for an address estimate.", route: "/api/delivery/estimate", statusCode: 503 })
    return NextResponse.json({ databaseReady: false, configured: false, error: "База данных пока недоступна." }, { status: 503, headers: noStore })
  }

  const apiKey = await getYandexGeocoderApiKey()
  const hasRestaurantCoordinates = context.delivery.latitude !== null && context.delivery.longitude !== null
  if (!apiKey || !hasRestaurantCoordinates) {
    const reason = !apiKey ? "missing_api_key" : "restaurant_coordinates_missing"
    await logAppEvent({ level: "WARN", category: "geo", event: "delivery.estimate.manual_review", message: "Address distance cannot be verified automatically; checkout remains available for manual review.", route: "/api/delivery/estimate", statusCode: 200, metadata: { reason, hasRestaurantCoordinates } })
    return NextResponse.json({ databaseReady: true, configured: false, error: "Автоматическая проверка адреса недоступна. Заказ можно оформить — менеджер уточнит доставку." }, { status: 200, headers: noStore })
  }

  try {
    const destination = await geocodeAddress(address, apiKey)
    if (!destination) {
      await logAppEvent({ level: "WARN", category: "geo", event: "delivery.estimate.address_unresolved", message: "Yandex returned no coordinates for the entered address; the order can be reviewed manually.", route: "/api/delivery/estimate", statusCode: 200, durationMs: Date.now() - startedAt })
      return NextResponse.json({ databaseReady: true, configured: false, error: "Адрес не удалось проверить автоматически. Заказ можно оформить — менеджер уточнит детали." }, { status: 200, headers: noStore })
    }
    const distanceKm = distanceInKm({ latitude: context.delivery.latitude!, longitude: context.delivery.longitude! }, destination)
    const radiusKm = Number(context.delivery.radiusKm)
    const quote = quoteDelivery({ distanceKm, radiusKm, extraKmFee: context.delivery.extraKmFee })
    await logAppEvent({ level: "INFO", category: "geo", event: "delivery.estimate.completed", message: "Yandex returned a delivery distance estimate.", route: "/api/delivery/estimate", statusCode: 200, durationMs: Date.now() - startedAt, metadata: { outOfZone: !quote.inZone, extraKm: quote.extraKm } })
    return NextResponse.json({
      databaseReady: true,
      configured: true,
      distanceKm: Number(distanceKm.toFixed(2)),
      radiusKm,
      outOfZone: !quote.inZone,
      extraKm: quote.extraKm,
      deliveryFee: fromCents(quote.feeCents),
    }, { headers: noStore })
  } catch (error) {
    await logAppEvent({ level: "WARN", category: "geo", event: "delivery.estimate.manual_review", message: "Yandex could not verify the address; checkout remains available for manual review.", route: "/api/delivery/estimate", statusCode: error instanceof YandexApiError ? error.statusCode : 503, durationMs: Date.now() - startedAt, metadata: { provider: "yandex", errorType: error instanceof Error ? error.name : "UnknownError" } })
    return NextResponse.json({ databaseReady: true, configured: false, error: "Автоматическая проверка адреса временно недоступна. Заказ можно оформить — менеджер уточнит доставку." }, { status: 200, headers: noStore })
  }
}
