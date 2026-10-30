import { NextResponse } from "next/server"
import { getPublicProductsByIds } from "@/lib/storefront"
import { isDatabaseConfigured } from "@/lib/db"

export const dynamic = "force-dynamic"

export async function GET(request: Request) {
  const url = new URL(request.url)
  const rawIds = url.searchParams.get("ids") ?? ""
  const ids = [...new Set(rawIds.split(",").filter((id) => /^[0-9a-f-]{36}$/i.test(id)))].slice(0, 200)
  const result = await getPublicProductsByIds(ids)
  return NextResponse.json(result, {
    status: result.databaseReady || !isDatabaseConfigured() ? 200 : 503,
    headers: { "Cache-Control": "no-store" },
  })
}
