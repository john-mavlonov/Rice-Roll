import { NextResponse } from "next/server"
import { customerDataProfileSchema, persistCustomerDataProfile } from "@/lib/customer-data-cookie"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

function isSameOriginRequest(request: Request) {
  const origin = request.headers.get("origin")
  if (!origin) return false

  try {
    const originUrl = new URL(origin)
    // In a reverse proxy, the browser-facing host and upstream host can differ.
    const requestHosts = [request.headers.get("x-forwarded-host"), request.headers.get("host")]
      .filter((host): host is string => Boolean(host))
      .flatMap((host) => host.split(","))
      .map((host) => host.trim())
      .filter(Boolean)

    return requestHosts.some((host) => {
      try {
        return new URL(`${originUrl.protocol}//${host}`).host.toLowerCase() === originUrl.host.toLowerCase()
      } catch {
        return false
      }
    })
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
