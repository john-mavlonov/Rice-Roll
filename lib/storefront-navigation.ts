import "server-only"
import { sanitizeContactWidgetSvg } from "@/lib/contact-widget"
import { parseMobileMenuLinks } from "@/lib/navigation-links"

export function parsePublicMobileMenuLinks(value: string | null | undefined) {
  return parseMobileMenuLinks(value).map((link) => ({
    ...link,
    iconSvg: link.iconSvg ? sanitizeContactWidgetSvg(link.iconSvg) ?? "" : "",
  }))
}
