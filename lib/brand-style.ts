import type { CSSProperties } from "react"
import type { PublicStoreSettings } from "@/lib/storefront"

function readableForeground(hex: string) {
  const value = hex.trim().replace(/^#/, "")
  const normalized = value.length === 3 ? [...value].map((channel) => `${channel}${channel}`).join("") : value
  if (!/^[\da-f]{6}$/i.test(normalized)) return "#ffffff"

  const channels = normalized.match(/.{2}/g)?.map((channel) => Number.parseInt(channel, 16) / 255)
  if (!channels || channels.length !== 3) return "#ffffff"

  const [red = 0, green = 0, blue = 0] = channels.map((channel) =>
    channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4,
  )
  const luminance = 0.2126 * red + 0.7152 * green + 0.0722 * blue
  const blackContrast = (luminance + 0.05) / 0.05
  const whiteContrast = 1.05 / (luminance + 0.05)

  return blackContrast >= whiteContrast ? "#000000" : "#ffffff"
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
