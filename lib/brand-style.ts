import type { CSSProperties } from "react"
import type { PublicStoreSettings } from "@/lib/storefront"

function readableForeground(hex: string) {
  const channels = hex.replace("#", "").match(/.{2}/g)?.map((channel) => Number.parseInt(channel, 16))
  if (!channels || channels.length !== 3 || channels.some((channel) => Number.isNaN(channel))) return "#fffaf2"
  const [red = 0, green = 0, blue = 0] = channels
  const luminance = (0.299 * red + 0.587 * green + 0.114 * blue) / 255
  return luminance > 0.62 ? "#183b32" : "#fffaf2"
}

export function getBrandStyle(settings: PublicStoreSettings): CSSProperties {
  return {
    "--store-primary": settings.primaryColor,
    "--store-secondary": settings.secondaryColor,
    "--store-accent": settings.accentColor,
    "--primary": settings.primaryColor,
    "--primary-foreground": readableForeground(settings.primaryColor),
    "--secondary": settings.secondaryColor,
    "--secondary-foreground": readableForeground(settings.secondaryColor),
    "--accent": settings.accentColor,
    "--accent-foreground": readableForeground(settings.accentColor),
    "--ring": settings.primaryColor,
  } as CSSProperties
}
