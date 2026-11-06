import { NextRequest, NextResponse } from "next/server"
import { DEFAULT_ADMIN_PATH, getAdminPath } from "@/lib/admin-path"

const CANONICAL_ADMIN_PATH = "/admin"

export async function proxy(request: NextRequest) {
  const pathname = request.nextUrl.pathname

  if (
    pathname === "/api" ||
    pathname.startsWith("/api/") ||
    pathname === "/_next" ||
    pathname.startsWith("/_next/") ||
    pathname.includes(".")
  ) {
    return NextResponse.next()
  }

  const adminPath = await getAdminPath()
  if (adminPath === DEFAULT_ADMIN_PATH) return NextResponse.next()

  if (pathname === CANONICAL_ADMIN_PATH || pathname.startsWith(`${CANONICAL_ADMIN_PATH}/`)) {
    const destination = request.nextUrl.clone()
    destination.pathname = `${adminPath}${pathname.slice(CANONICAL_ADMIN_PATH.length)}`
    return NextResponse.redirect(destination)
  }

  if (pathname === adminPath || pathname.startsWith(`${adminPath}/`)) {
    const destination = request.nextUrl.clone()
    destination.pathname = `${CANONICAL_ADMIN_PATH}${pathname.slice(adminPath.length)}`
    return NextResponse.rewrite(destination)
  }

  return NextResponse.next()
}

export const config = {
  matcher: ["/:path*"],
}
