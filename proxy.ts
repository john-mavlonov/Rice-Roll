import { NextRequest, NextResponse } from "next/server"
import { ADMIN_NOT_FOUND_SLUG, DEFAULT_ADMIN_PATH, getAdminPath, shouldBlockLegacyAdminPath } from "@/lib/admin-path"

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

  if (pathname === `${adminPath}/api` || pathname.startsWith(`${adminPath}/api/`)) {
    const destination = request.nextUrl.clone()
    destination.pathname = pathname.slice(adminPath.length)
    return NextResponse.rewrite(destination)
  }

  if (shouldBlockLegacyAdminPath(pathname, adminPath)) {
    const destination = request.nextUrl.clone()
    destination.pathname = `/${ADMIN_NOT_FOUND_SLUG}`
    return NextResponse.rewrite(destination)
  }

  if (adminPath === DEFAULT_ADMIN_PATH) return NextResponse.next()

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
