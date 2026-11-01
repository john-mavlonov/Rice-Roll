import { NextResponse } from "next/server"
import { requireAdmin } from "@/lib/admin-auth"
import { logAppEvent } from "@/lib/app-logger"
import { testYandexConnection } from "@/lib/geo"

export const dynamic = "force-dynamic"

export async function POST() {
  try {
    await requireAdmin()
  } catch {
    return NextResponse.json({ error: "Требуется вход администратора." }, { status: 401, headers: { "Cache-Control": "no-store" } })
  }

  try {
    const result = await testYandexConnection()
    if (!result.configured) {
      await logAppEvent({ level: "WARN", category: "geo", event: "admin.yandex_test.key_missing", message: "Admin tested Yandex endpoints, but no API key is configured.", route: "/api/admin/yandex/test", statusCode: 400 })
      return NextResponse.json({ configured: false, error: "Добавьте API-ключ Яндекса в настройках администратора." }, { status: 400, headers: { "Cache-Control": "no-store" } })
    }

    const ok = result.geosuggest.ok && result.geocoder.ok
    await logAppEvent({ level: ok ? "INFO" : "WARN", category: "geo", event: "admin.yandex_test.completed", message: "Admin tested Yandex Geosuggest and Geocoder separately.", route: "/api/admin/yandex/test", statusCode: result.geocoder.statusCode ?? result.geosuggest.statusCode, metadata: { geosuggestOk: result.geosuggest.ok, geosuggestStatus: result.geosuggest.statusCode, suggestionCount: result.geosuggest.resultCount, geocoderOk: result.geocoder.ok, geocoderStatus: result.geocoder.statusCode } })
    return NextResponse.json({ ok, ...result }, { headers: { "Cache-Control": "no-store" } })
  } catch (error) {
    await logAppEvent({ level: "ERROR", category: "geo", event: "admin.yandex_test.failed", message: "Yandex integration test could not be completed.", route: "/api/admin/yandex/test", statusCode: 502, metadata: { errorType: error instanceof Error ? error.name : "UnknownError" } })
    return NextResponse.json({ error: "Не удалось выполнить проверку Яндекс API. Подробности сохранены в журнале." }, { status: 502, headers: { "Cache-Control": "no-store" } })
  }
}
