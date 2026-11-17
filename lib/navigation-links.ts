export type StoreNavigationLink = {
  id: string
  label: string
  href: string
  iconSvg: string
}

export function isInternalStoreHref(href: string) {
  if (!href.startsWith("/") || href.startsWith("//") || href.startsWith("/\\")) return false
  try {
    return new URL(href, "https://store.invalid").origin === "https://store.invalid"
  } catch {
    return false
  }
}

export function isSafeStoreHref(href: string) {
  if (!href || href.length > 2048 || /[\u0000-\u001f\u007f]/.test(href)) return false
  if (isInternalStoreHref(href)) return true
  if (href.startsWith("/") || href.startsWith("\\")) return false

  try {
    const parsed = new URL(href)
    return ["https:", "http:", "mailto:", "tel:"].includes(parsed.protocol)
  } catch {
    return false
  }
}

export function isExternalWebHref(href: string) {
  try {
    const protocol = new URL(href).protocol
    return protocol === "https:" || protocol === "http:"
  } catch {
    return false
  }
}

export function parseMobileMenuLinks(value: string | null | undefined): StoreNavigationLink[] {
  if (!value) return []
  let parsed: unknown
  try {
    parsed = JSON.parse(value)
  } catch {
    return []
  }
  if (!Array.isArray(parsed)) return []

  const ids = new Set<string>()
  return parsed.slice(0, 8).flatMap((entry, index) => {
    if (!entry || typeof entry !== "object" || Array.isArray(entry)) return []
    const link = entry as Record<string, unknown>
    const id = typeof link.id === "string" && link.id.length > 0 && link.id.length <= 80 ? link.id : `mobile-link-${index + 1}`
    const label = typeof link.label === "string" ? link.label.trim().slice(0, 40) : ""
    const href = typeof link.href === "string" ? link.href.trim() : ""
    const iconSvg = typeof link.iconSvg === "string" && link.iconSvg.length <= 24 * 1024 ? link.iconSvg : ""
    if (ids.has(id) || !label || !isSafeStoreHref(href)) return []
    ids.add(id)
    return [{ id, label, href, iconSvg }]
  })
}
