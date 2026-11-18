import { slugify } from "@/lib/slug"

export function getOrderNumberPrefix(storeName: string) {
  return slugify(storeName).replaceAll("-", "").slice(0, 12).toUpperCase() || "STORE"
}

export function replaceBrandName(value: string, previousName: string, nextName: string) {
  const previous = previousName.trim()
  const next = nextName.trim()
  if (!previous || !value || previous === next) return value

  const escaped = previous.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
  const pattern = new RegExp(`(?<![\\p{L}\\p{N}])${escaped}(?![\\p{L}\\p{N}])`, "giu")
  return value.replace(pattern, next)
}
