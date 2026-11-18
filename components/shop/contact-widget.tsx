import { Headset, MessageCircle, MessageSquare, MessagesSquare, Phone, Send } from "lucide-react"
import { isContactWidgetIcon, sanitizeContactWidgetSvg, type ContactWidgetIcon } from "@/lib/contact-widget"

const icons = {
  "message-circle": MessageCircle,
  "message-square": MessageSquare,
  "messages-square": MessagesSquare,
  send: Send,
  headset: Headset,
  phone: Phone,
} satisfies Record<Exclude<ContactWidgetIcon, "telegram">, typeof MessageCircle>

export function ContactWidget({
  enabled,
  url,
  icon,
  customSvg,
  customSvgColor,
  colorMode,
  customSvgSize,
  customSvgOffsetX,
  customSvgOffsetY,
  label,
}: {
  enabled: boolean
  url: string
  icon: string
  customSvg: string | null
  customSvgColor: string
  colorMode: string
  customSvgSize: number
  customSvgOffsetX: number
  customSvgOffsetY: number
  label: string
}) {
  if (!enabled || !url) return null

  let href: string
  try {
    const parsedUrl = new URL(url)
    if (parsedUrl.protocol !== "https:" && parsedUrl.protocol !== "http:") return null
    href = parsedUrl.toString()
  } catch {
    return null
  }

  const safeCustomSvg = customSvg ? sanitizeContactWidgetSvg(customSvg) : null
  const isTelegram = icon === "telegram"
  const Icon = isContactWidgetIcon(icon) && !isTelegram ? icons[icon] : MessageCircle
  const accessibleLabel = label.trim() || "Написать нам"
  const safeColor = /^#[0-9a-f]{6}$/i.test(customSvgColor) ? customSvgColor : "#ffffff"
  const iconTextColor = colorMode === "PRIMARY_FOREGROUND" ? "var(--primary-foreground)" : safeColor
  const safeSize = Number.isInteger(customSvgSize) && customSvgSize >= 12 && customSvgSize <= 40 ? customSvgSize : 24
  const maxOffset = Math.max(0, Math.floor(56 / (2 * Math.SQRT2) - safeSize / 2))
  const safeOffsetX = Number.isInteger(customSvgOffsetX) ? Math.max(-maxOffset, Math.min(maxOffset, customSvgOffsetX)) : 0
  const safeOffsetY = Number.isInteger(customSvgOffsetY) ? Math.max(-maxOffset, Math.min(maxOffset, customSvgOffsetY)) : 0
  const svgMaskImage = safeCustomSvg ? `url("data:image/svg+xml;charset=utf-8,${encodeURIComponent(safeCustomSvg)}")` : undefined

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={accessibleLabel}
      title={accessibleLabel}
      className="fixed right-4 bottom-20 z-50 flex size-14 items-center justify-center gap-2 rounded-full bg-primary px-3 text-primary-foreground shadow-lg transition-all hover:scale-[1.03] hover:bg-primary/90 hover:shadow-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 sm:size-auto sm:min-h-14 sm:px-5 md:bottom-6"
      style={{ color: iconTextColor }}
    >
      {safeCustomSvg ? (
        <span
          aria-hidden="true"
          className="block shrink-0"
          style={{
            width: `${safeSize}px`,
            height: `${safeSize}px`,
            backgroundColor: iconTextColor,
            transform: `translate(${safeOffsetX}px, ${safeOffsetY}px)`,
            maskImage: svgMaskImage,
            WebkitMaskImage: svgMaskImage,
            maskRepeat: "no-repeat",
            WebkitMaskRepeat: "no-repeat",
            maskPosition: "center",
            WebkitMaskPosition: "center",
            maskSize: "contain",
            WebkitMaskSize: "contain",
          }}
        />
      ) : isTelegram ? (
        <span aria-hidden="true" className="size-6 shrink-0" style={{ backgroundColor: "currentColor", maskImage: 'url("/images/telegram-logo.svg")', WebkitMaskImage: 'url("/images/telegram-logo.svg")', maskRepeat: "no-repeat", WebkitMaskRepeat: "no-repeat", maskPosition: "center", WebkitMaskPosition: "center", maskSize: "contain", WebkitMaskSize: "contain" }} />
      ) : (
        <Icon aria-hidden="true" className="size-6" />
      )}
      <span className="hidden max-w-48 text-sm font-medium sm:inline">{accessibleLabel}</span>
    </a>
  )
}
