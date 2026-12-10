import { isDatabaseConfigured, prisma } from "@/lib/db"

export const DEFAULT_ADMIN_PATH = "/admin"
export const ADMIN_NOT_FOUND_SLUG = "admin-not-found"

const reservedAdminSegments = new Set([
  ADMIN_NOT_FOUND_SLUG,
  "api",
  "_next",
  "catalog",
  "checkout",
  "favorites",
  "history",
  "product",
  "uploads",
  "robots.txt",
  "sitemap.xml",
  "favicon.ico",
  "manifest.webmanifest",
])

export function normalizeAdminPath(value: unknown): string | null {
  if (typeof value !== "string") return null

  const trimmed = value.trim().toLowerCase()
  if (trimmed === DEFAULT_ADMIN_PATH || trimmed === "admin") return DEFAULT_ADMIN_PATH

  const segment = trimmed.startsWith("/") ? trimmed.slice(1) : trimmed
  if (
    segment.length < 3 ||
    segment.length > 40 ||
    !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(segment) ||
    reservedAdminSegments.has(segment)
  ) {
    return null
  }

  return `/${segment}`
}

export function resolveAdminRedirect(destination: string, adminPath: string): string {
  return destination.replace(/^\/admin(?=\/|[?#]|$)/, adminPath)
}

export function shouldBlockLegacyAdminPath(pathname: string, adminPath: string): boolean {
  return (
    adminPath !== DEFAULT_ADMIN_PATH &&
    (pathname === DEFAULT_ADMIN_PATH || pathname.startsWith(`${DEFAULT_ADMIN_PATH}/`))
  )
}

const ADMIN_PATH_CACHE_TTL_MS = 30_000
let adminPathCache: { value: string; expiresAt: number } | null = null

export function invalidateAdminPathCache(nextPath?: string) {
  if (nextPath) {
    adminPathCache = { value: nextPath, expiresAt: Date.now() + ADMIN_PATH_CACHE_TTL_MS }
  } else {
    adminPathCache = null
  }
}

export async function getAdminPath(): Promise<string> {
  if (!isDatabaseConfigured()) return DEFAULT_ADMIN_PATH

  const now = Date.now()
  if (adminPathCache && adminPathCache.expiresAt > now) {
    return adminPathCache.value
  }

  try {
    const settings = await prisma.storeSettings.findUnique({
      where: { id: "default" },
      select: { adminPath: true },
    })
    const resolved = normalizeAdminPath(settings?.adminPath) ?? DEFAULT_ADMIN_PATH
    adminPathCache = { value: resolved, expiresAt: now + ADMIN_PATH_CACHE_TTL_MS }
    return resolved
  } catch {
    return DEFAULT_ADMIN_PATH
  }
}
