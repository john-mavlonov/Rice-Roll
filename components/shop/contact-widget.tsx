import Image from "next/image"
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
  label,
}: {
  enabled: boolean
  url: string
  icon: string
  customSvg: string | null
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

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={accessibleLabel}
      title={accessibleLabel}
      className="fixed right-4 bottom-20 z-50 flex size-14 items-center justify-center gap-2 rounded-full bg-primary px-3 text-primary-foreground shadow-lg transition-all hover:scale-[1.03] hover:bg-primary/90 hover:shadow-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 sm:size-auto sm:min-h-14 sm:px-5 md:bottom-6"
    >
      {safeCustomSvg ? (
        <span aria-hidden="true" className="size-6 shrink-0 [&>svg]:block [&>svg]:size-full" dangerouslySetInnerHTML={{ __html: safeCustomSvg }} />
      ) : isTelegram ? (
        <Image src="/images/telegram-logo.svg" alt="" aria-hidden="true" width={24} height={24} className="size-6 shrink-0" />
      ) : (
        <Icon aria-hidden="true" className="size-6" />
      )}
      <span className="hidden max-w-48 text-sm font-medium sm:inline">{accessibleLabel}</span>
    </a>
  )
}
