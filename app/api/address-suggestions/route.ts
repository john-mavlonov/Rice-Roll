import { NextResponse } from "next/server"
import { addressQuerySchema } from "@/lib/schemas"
import { searchAddresses } from "@/lib/geo"
import { getYandexGeocoderApiKey } from "@/lib/integrations"
import { logAppEvent } from "@/lib/app-logger"
import { consumeRateLimit, getClientAddress } from "@/lib/rate-limit"

export const dynamic = "force-dynamic"

export async function GET(request: Request) {
  const startedAt = Date.now()
  const limit = consumeRateLimit(`address:${getClientAddress(request.headers)}`, 24, 60_000)
  if (!limit.allowed) {
    await logAppEvent({ level: "WARN", category: "geo", event: "geosuggest.rate_limited", message: "Address suggestion request was rate limited.", route: "/api/address-suggestions", statusCode: 429 })
    return NextResponse.json({ configured: true, suggestions: [], error: "Слишком много запросов. Попробуйте чуть позже." }, { status: 429, headers: { "Cache-Control": "no-store" } })
  }
  const query = new URL(request.url).searchParams.get("q") ?? ""
  const parsed = addressQuerySchema.safeParse({ query })
  if (!parsed.success) return NextResponse.json({ configured: true, suggestions: [] }, { headers: { "Cache-Control": "no-store" } })

  const apiKey = await getYandexGeocoderApiKey()
  if (!apiKey) {
    await logAppEvent({ level: "WARN", category: "geo", event: "geosuggest.key_missing", message: "No server-side Yandex key is configured for address suggestions.", route: "/api/address-suggestions", statusCode: 503 })
    return NextResponse.json({ configured: false, suggestions: [] }, { headers: { "Cache-Control": "no-store" } })
  }

  try {
    const suggestions = await searchAddresses(parsed.data.query, apiKey)
    await logAppEvent({ level: "INFO", category: "geo", event: "geosuggest.completed", message: "Yandex address suggestions returned.", route: "/api/address-suggestions", statusCode: 200, durationMs: Date.now() - startedAt, metadata: { provider: "yandex", resultCount: suggestions.length, termLength: parsed.data.query.length } })
    return NextResponse.json({ configured: true, suggestions }, { headers: { "Cache-Control": "no-store" } })
  } catch (error) {
    await logAppEvent({ level: "WARN", category: "geo", event: "geosuggest.failed", message: "Address suggestions could not be loaded. Request data and API key are excluded from logs.", route: "/api/address-suggestions", statusCode: error instanceof Error && "statusCode" in error && typeof error.statusCode === "number" ? error.statusCode : 503, durationMs: Date.now() - startedAt, metadata: { provider: "yandex", errorType: error instanceof Error ? error.name : "UnknownError" } })
    return NextResponse.json({ configured: true, suggestions: [], error: "Подсказки адреса сейчас недоступны. Проверьте ключ Яндекса в админке." }, { status: 503, headers: { "Cache-Control": "no-store" } })
  }
}
