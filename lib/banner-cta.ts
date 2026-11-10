import { isSafeStoreHref } from "@/lib/navigation-links"

export type BannerCtaButton = {
  id: string
  label: string
  href: string
  backgroundColor: string
  textColor: string
}

export type BannerCtaSettings = {
  buttons: BannerCtaButton[]
  verticalPosition: "top" | "center" | "bottom"
  horizontalAlignment: "left" | "center" | "right"
  direction: "row" | "column"
  gap: number
}

export const DEFAULT_BANNER_CTA_SETTINGS: BannerCtaSettings = {
  buttons: [],
  verticalPosition: "bottom",
  horizontalAlignment: "left",
  direction: "row",
  gap: 12,
}

const isHexColor = (value: unknown): value is string => typeof value === "string" && /^#[\da-f]{6}$/i.test(value)
const positions = ["top", "center", "bottom"] as const
const alignments = ["left", "center", "right"] as const
const directions = ["row", "column"] as const

export function parseBannerCtaSettings(value: string | null | undefined): BannerCtaSettings {
  let parsed: unknown
  try {
    parsed = value ? JSON.parse(value) : null
  } catch {
    parsed = null
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return { ...DEFAULT_BANNER_CTA_SETTINGS, buttons: [] }

  const candidate = parsed as Record<string, unknown>
  const buttons = Array.isArray(candidate.buttons)
    ? candidate.buttons.slice(0, 6).flatMap((entry, index) => {
      if (!entry || typeof entry !== "object" || Array.isArray(entry)) return []
      const button = entry as Record<string, unknown>
      const id = typeof button.id === "string" && button.id.length <= 80 ? button.id : `banner-button-${index + 1}`
      const label = typeof button.label === "string" ? button.label.trim().slice(0, 48) : ""
      const href = typeof button.href === "string" ? button.href.trim() : ""
      const backgroundColor = button.backgroundColor
      const textColor = button.textColor
      if (!label || !isSafeStoreHref(href) || !isHexColor(backgroundColor) || !isHexColor(textColor)) return []
      return [{ id, label, href, backgroundColor, textColor }]
    })
    : []

  return {
    buttons,
    verticalPosition: positions.includes(candidate.verticalPosition as typeof positions[number]) ? candidate.verticalPosition as BannerCtaSettings["verticalPosition"] : DEFAULT_BANNER_CTA_SETTINGS.verticalPosition,
    horizontalAlignment: alignments.includes(candidate.horizontalAlignment as typeof alignments[number]) ? candidate.horizontalAlignment as BannerCtaSettings["horizontalAlignment"] : DEFAULT_BANNER_CTA_SETTINGS.horizontalAlignment,
    direction: directions.includes(candidate.direction as typeof directions[number]) ? candidate.direction as BannerCtaSettings["direction"] : DEFAULT_BANNER_CTA_SETTINGS.direction,
    gap: typeof candidate.gap === "number" && Number.isInteger(candidate.gap) && candidate.gap >= 0 && candidate.gap <= 32 ? candidate.gap : DEFAULT_BANNER_CTA_SETTINGS.gap,
  }
}
