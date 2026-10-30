import { NextResponse } from "next/server"
import { addressQuerySchema } from "@/lib/schemas"
import { hasGeocoderKey, searchAddresses } from "@/lib/geo"
import { consumeRateLimit, getClientAddress } from "@/lib/rate-limit"

export const dynamic = "force-dynamic"

export async function GET(request: Request) {
  const limit = consumeRateLimit(`address:${getClientAddress(request.headers)}`, 24, 60_000)
  if (!limit.allowed) return NextResponse.json({ configured: hasGeocoderKey(), suggestions: [], error: "Слишком много запросов. Попробуйте чуть позже." }, { status: 429 })
  const query = new URL(request.url).searchParams.get("q") ?? ""
  const parsed = addressQuerySchema.safeParse({ query })
  if (!parsed.success) return NextResponse.json({ configured: hasGeocoderKey(), suggestions: [] })
  if (!hasGeocoderKey()) return NextResponse.json({ configured: false, suggestions: [] })

  try {
    const suggestions = await searchAddresses(parsed.data.query)
    return NextResponse.json({ configured: true, suggestions }, { headers: { "Cache-Control": "no-store" } })
  } catch {
    return NextResponse.json({ configured: true, suggestions: [], error: "Подсказки адреса сейчас недоступны." }, { status: 503 })
  }
}
