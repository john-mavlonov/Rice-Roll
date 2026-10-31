import { NextResponse } from "next/server"
import { addressQuerySchema } from "@/lib/schemas"
import { searchAddresses } from "@/lib/geo"
import { getYandexGeocoderApiKey } from "@/lib/integrations"
import { consumeRateLimit, getClientAddress } from "@/lib/rate-limit"

export const dynamic = "force-dynamic"

export async function GET(request: Request) {
  const limit = consumeRateLimit(`address:${getClientAddress(request.headers)}`, 24, 60_000)
  if (!limit.allowed) return NextResponse.json({ configured: true, suggestions: [], error: "Слишком много запросов. Попробуйте чуть позже." }, { status: 429, headers: { "Cache-Control": "no-store" } })
  const query = new URL(request.url).searchParams.get("q") ?? ""
  const parsed = addressQuerySchema.safeParse({ query })
  if (!parsed.success) return NextResponse.json({ configured: true, suggestions: [] }, { headers: { "Cache-Control": "no-store" } })

  const apiKey = await getYandexGeocoderApiKey()
  if (!apiKey) return NextResponse.json({ configured: false, suggestions: [] }, { headers: { "Cache-Control": "no-store" } })

  try {
    const suggestions = await searchAddresses(parsed.data.query, apiKey)
    return NextResponse.json({ configured: true, suggestions }, { headers: { "Cache-Control": "no-store" } })
  } catch {
    return NextResponse.json({ configured: true, suggestions: [], error: "Подсказки адреса сейчас недоступны. Проверьте ключ Яндекса в админке." }, { status: 503, headers: { "Cache-Control": "no-store" } })
  }
}
