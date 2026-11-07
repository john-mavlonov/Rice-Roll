import { NextResponse } from "next/server"
import { customerDataProfileSchema, persistCustomerDataProfile } from "@/lib/customer-data-cookie"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

function isSameOriginRequest(request: Request) {
  const origin = request.headers.get("origin")
  const host = request.headers.get("x-forwarded-host")?.split(",")[0].trim() || request.headers.get("host")
  if (!origin || !host) return false

  try {
    return new URL(origin).host.toLowerCase() === host.toLowerCase()
  } catch {
    return false
  }
}

export async function POST(request: Request) {
  if (!isSameOriginRequest(request)) {
    return NextResponse.json({ saved: false }, { status: 403, headers: { "Cache-Control": "no-store" } })
  }

  const contentLength = Number(request.headers.get("content-length") ?? 0)
  if (contentLength > 8_000) {
    return NextResponse.json({ saved: false }, { status: 413, headers: { "Cache-Control": "no-store" } })
  }

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ saved: false }, { status: 400, headers: { "Cache-Control": "no-store" } })
  }

  const parsed = customerDataProfileSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json({ saved: false }, { status: 400, headers: { "Cache-Control": "no-store" } })
  }

  const saved = await persistCustomerDataProfile(parsed.data)
  return NextResponse.json({ saved }, { headers: { "Cache-Control": "no-store" } })
}
