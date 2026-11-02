import { Headset, MessageCircle, MessageSquare, MessagesSquare, Phone, Send } from "lucide-react"
import { isContactWidgetIcon, type ContactWidgetIcon } from "@/lib/contact-widget"

const icons = {
  "message-circle": MessageCircle,
  "message-square": MessageSquare,
  "messages-square": MessagesSquare,
  send: Send,
  headset: Headset,
  phone: Phone,
} satisfies Record<ContactWidgetIcon, typeof MessageCircle>

export function ContactWidget({
  enabled,
  url,
  icon,
  storeName,
}: {
  enabled: boolean
  url: string
  icon: string
  storeName: string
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

  const Icon = isContactWidgetIcon(icon) ? icons[icon] : MessageCircle

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`Связаться с ${storeName}`}
      title={`Связаться с ${storeName}`}
      className="fixed right-4 bottom-20 z-50 flex size-14 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lg transition-transform hover:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 md:bottom-6"
    >
      <Icon aria-hidden="true" className="size-6" />
    </a>
  )
}
