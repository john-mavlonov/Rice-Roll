import { NextResponse } from "next/server"
import { requireAdmin } from "@/lib/admin-auth"
import { testYandexConnection } from "@/lib/geo"

export const dynamic = "force-dynamic"

export async function POST() {
  try {
    await requireAdmin()
  } catch {
    return NextResponse.json({ error: "Требуется вход администратора." }, { status: 401 })
  }

  try {
    const result = await testYandexConnection()
    if (!result.configured) {
      return NextResponse.json({ error: "Добавьте API-ключ Яндекса в настройках администратора." }, { status: 400 })
    }
    if (!result.geocoderWorks) {
      return NextResponse.json({ error: "Ключ принят, но Геокодер не вернул координаты. Проверьте доступ к Geocoder API." }, { status: 502 })
    }
    return NextResponse.json({ ok: true, suggestionCount: result.suggestionCount }, { headers: { "Cache-Control": "no-store" } })
  } catch {
    return NextResponse.json({ error: "Не удалось связаться с Яндекс API. Проверьте ключ и доступ к Geosuggest/Geocoder." }, { status: 502 })
  }
}
