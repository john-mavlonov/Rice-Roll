// Хелпер для JSON-ответов
import { NextResponse } from "next/server"
// Схема проверки текста запроса
import { addressQuerySchema } from "@/lib/schemas"
// Поиск вариантов адреса в Яндексе
import { searchAddresses } from "@/lib/geo"
// Получение ключа Яндекса
import { getYandexGeocoderApiKey } from "@/lib/integrations"
// Запись событий в журнал
import { logAppEvent } from "@/lib/app-logger"
// Ограничение частоты запросов
import { consumeRateLimit, getClientAddress } from "@/lib/rate-limit"

// Маршрут всегда выполняется заново
export const dynamic = "force-dynamic"

// GET /api/address-suggestions?q=... — подсказки адреса при оформлении заказа
export async function GET(request: Request) {
  // Запоминаем время старта
  const startedAt = Date.now()
  // Не более 24 запросов в минуту с одного адреса
  const limit = consumeRateLimit(`address:${getClientAddress(request.headers)}`, 24, 60_000)
  // Если лимит превышен
  if (!limit.allowed) {
    // Записываем событие
    await logAppEvent({ level: "WARN", category: "geo", event: "geosuggest.rate_limited", message: "Address suggestion request was rate limited.", route: "/api/address-suggestions", statusCode: 429 })
    // Отвечаем 429 «слишком много запросов»
    return NextResponse.json({ configured: true, suggestions: [], error: "Слишком много запросов. Попробуйте чуть позже." }, { status: 429, headers: { "Cache-Control": "no-store" } })
  }
  // Берём текст запроса из параметра q
  const query = new URL(request.url).searchParams.get("q") ?? ""
  // Проверяем длину и формат
  const parsed = addressQuerySchema.safeParse({ query })
  // Если запрос слишком короткий — возвращаем пустой список
  if (!parsed.success) return NextResponse.json({ configured: true, suggestions: [] }, { headers: { "Cache-Control": "no-store" } })

  // Получаем ключ Яндекса
  const apiKey = await getYandexGeocoderApiKey()
  // Если ключа нет
  if (!apiKey) {
    // Записываем предупреждение
    await logAppEvent({ level: "WARN", category: "geo", event: "geosuggest.key_missing", message: "No server-side Yandex key is configured for address suggestions.", route: "/api/address-suggestions", statusCode: 503 })
    // Сообщаем браузеру, что подсказки не настроены
    return NextResponse.json({ configured: false, suggestions: [] }, { headers: { "Cache-Control": "no-store" } })
  }

  // Пробуем получить подсказки
  try {
    // Запрос в Яндекс
    const suggestions = await searchAddresses(parsed.data.query, apiKey)
    // Записываем успех (сам текст адреса в журнал не попадает, только длина)
    await logAppEvent({ level: "INFO", category: "geo", event: "geosuggest.completed", message: "Yandex address suggestions returned.", route: "/api/address-suggestions", statusCode: 200, durationMs: Date.now() - startedAt, metadata: { provider: "yandex", resultCount: suggestions.length, termLength: parsed.data.query.length } })
    // Отдаём список подсказок
    return NextResponse.json({ configured: true, suggestions }, { headers: { "Cache-Control": "no-store" } })
  } catch (error) {
    // Записываем ошибку (ключ и запрос в журнал не попадают)
    await logAppEvent({ level: "WARN", category: "geo", event: "geosuggest.failed", message: "Address suggestions could not be loaded. Request data and API key are excluded from logs.", route: "/api/address-suggestions", statusCode: error instanceof Error && "statusCode" in error && typeof error.statusCode === "number" ? error.statusCode : 503, durationMs: Date.now() - startedAt, metadata: { provider: "yandex", errorType: error instanceof Error ? error.name : "UnknownError" } })
    // Отвечаем 503 с понятным сообщением
    return NextResponse.json({ configured: true, suggestions: [], error: "Подсказки адреса сейчас недоступны. Проверьте ключ Яндекса в админке." }, { status: 503, headers: { "Cache-Control": "no-store" } })
  }
}
