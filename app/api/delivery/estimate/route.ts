import { NextResponse } from "next/server"
import { getStoreContext } from "@/lib/storefront"
import { distanceInKm, geocodeAddress } from "@/lib/geo"
import { getYandexGeocoderApiKey } from "@/lib/integrations"
import { consumeRateLimit, getClientAddress } from "@/lib/rate-limit"

export const dynamic = "force-dynamic"

export async function GET(request: Request) {
  const limit = consumeRateLimit(`estimate:${getClientAddress(request.headers)}`, 18, 60_000)
  if (!limit.allowed) return NextResponse.json({ configured: false, error: "Слишком много проверок адреса. Повторите позже." }, { status: 429 })
  const address = new URL(request.url).searchParams.get("address")?.trim() ?? ""
  if (address.length < 6 || address.length > 400) return NextResponse.json({ configured: false, error: "Укажите адрес доставки." }, { status: 400 })

  const context = await getStoreContext()
  if (!context.databaseReady) return NextResponse.json({ databaseReady: false, configured: false, error: "База данных пока недоступна." }, { status: 503 })
  const apiKey = await getYandexGeocoderApiKey()
  if (!apiKey || context.delivery.latitude === null || context.delivery.longitude === null) {
    return NextResponse.json({ databaseReady: true, configured: false, error: "Настройте Яндекс API и адрес ресторана в админке." }, { status: 200 })
  }

  try {
    const destination = await geocodeAddress(address, apiKey)
    if (!destination) return NextResponse.json({ databaseReady: true, configured: false, error: "Не удалось найти этот адрес. Уточните номер дома." }, { status: 200 })
    const distanceKm = distanceInKm({ latitude: context.delivery.latitude, longitude: context.delivery.longitude }, destination)
    const radiusKm = Number(context.delivery.radiusKm)
    return NextResponse.json({
      databaseReady: true,
      configured: true,
      distanceKm: Number(distanceKm.toFixed(2)),
      radiusKm,
      outOfZone: distanceKm > radiusKm,
      deliveryFee: context.delivery.deliveryFee,
    }, { headers: { "Cache-Control": "no-store" } })
  } catch {
    return NextResponse.json({ databaseReady: true, configured: false, error: "Сервис адресов временно недоступен." }, { status: 503 })
  }
}
