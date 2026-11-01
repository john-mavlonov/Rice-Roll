// Хелпер для JSON-ответов
import { NextResponse } from "next/server"
// Проверка, что запрос делает администратор
import { requireAdmin } from "@/lib/admin-auth"
// Запись событий в журнал
import { logAppEvent } from "@/lib/app-logger"
// Функция проверки ключа Яндекса
import { testYandexConnection } from "@/lib/geo"

// Маршрут всегда выполняется заново
export const dynamic = "force-dynamic"

// POST /api/admin/yandex/test — кнопка «Проверить Яндекс» в админке
export async function POST() {
  // Сначала убеждаемся, что пользователь — администратор
  try {
    // Бросает ошибку, если нет входа
    await requireAdmin()
  } catch {
    // Отвечаем 401 «требуется вход»
    return NextResponse.json({ error: "Требуется вход администратора." }, { status: 401, headers: { "Cache-Control": "no-store" } })
  }

  // Выполняем проверку
  try {
    // Проверяем оба сервиса Яндекса
    const result = await testYandexConnection()
    // Если ключ не задан
    if (!result.configured) {
      // Записываем предупреждение
      await logAppEvent({ level: "WARN", category: "geo", event: "admin.yandex_test.key_missing", message: "Admin tested Yandex endpoints, but no API key is configured.", route: "/api/admin/yandex/test", statusCode: 400 })
      // Отвечаем 400 с подсказкой
      return NextResponse.json({ configured: false, error: "Добавьте API-ключ Яндекса в настройках администратора." }, { status: 400, headers: { "Cache-Control": "no-store" } })
    }

    // Всё хорошо, только если оба сервиса ответили успешно
    const ok = result.geosuggest.ok && result.geocoder.ok
    // Записываем итог проверки
    await logAppEvent({ level: ok ? "INFO" : "WARN", category: "geo", event: "admin.yandex_test.completed", message: "Admin tested Yandex Geosuggest and Geocoder separately.", route: "/api/admin/yandex/test", statusCode: result.geocoder.statusCode ?? result.geosuggest.statusCode, metadata: { geosuggestOk: result.geosuggest.ok, geosuggestStatus: result.geosuggest.statusCode, suggestionCount: result.geosuggest.resultCount, geocoderOk: result.geocoder.ok, geocoderStatus: result.geocoder.statusCode } })
    // Возвращаем подробный результат
    return NextResponse.json({ ok, ...result }, { headers: { "Cache-Control": "no-store" } })
  } catch (error) {
    // Записываем ошибку
    await logAppEvent({ level: "ERROR", category: "geo", event: "admin.yandex_test.failed", message: "Yandex integration test could not be completed.", route: "/api/admin/yandex/test", statusCode: 502, metadata: { errorType: error instanceof Error ? error.name : "UnknownError" } })
    // Отвечаем 502
    return NextResponse.json({ error: "Не удалось выполнить проверку Яндекс API. Подробности сохранены в журнале." }, { status: 502, headers: { "Cache-Control": "no-store" } })
  }
}
