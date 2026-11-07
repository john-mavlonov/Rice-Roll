import sanitizeHtml from "sanitize-html"

export const CONTACT_WIDGET_SVG_MAX_BYTES = 24 * 1024

const allowedSvgTags = ["svg", "g", "path", "circle", "ellipse", "rect", "line", "polyline", "polygon"]
const allowedSvgAttributes = {
  svg: ["viewbox", "width", "height", "fill", "stroke", "stroke-width", "stroke-linecap", "stroke-linejoin", "fill-rule", "clip-rule"],
  g: ["fill", "stroke", "stroke-width", "stroke-linecap", "stroke-linejoin", "fill-rule", "clip-rule", "transform", "opacity"],
  path: ["d", "fill", "stroke", "stroke-width", "stroke-linecap", "stroke-linejoin", "fill-rule", "clip-rule", "transform", "opacity"],
  circle: ["cx", "cy", "r", "fill", "stroke", "stroke-width", "opacity"],
  ellipse: ["cx", "cy", "rx", "ry", "fill", "stroke", "stroke-width", "opacity"],
  rect: ["x", "y", "width", "height", "rx", "ry", "fill", "stroke", "stroke-width", "opacity"],
  line: ["x1", "x2", "y1", "y2", "stroke", "stroke-width", "stroke-linecap", "opacity"],
  polyline: ["points", "fill", "stroke", "stroke-width", "stroke-linecap", "stroke-linejoin", "opacity"],
  polygon: ["points", "fill", "stroke", "stroke-width", "stroke-linecap", "stroke-linejoin", "opacity"],
}

export function sanitizeContactWidgetSvg(value: string): string | null {
  const source = value.trim()
  if (!source || new TextEncoder().encode(source).byteLength > CONTACT_WIDGET_SVG_MAX_BYTES) return null

  // SVG data URIs are XML-parsed, so restore the case-sensitive viewBox and required namespace after sanitization.
  const sanitized = sanitizeHtml(source, {
    allowedTags: allowedSvgTags,
    allowedAttributes: allowedSvgAttributes,
    disallowedTagsMode: "discard",
  }).trim()
    .replace(/\bviewbox(?=\s*=)/gi, "viewBox")
    .replace(/^<svg(?=[\s>])/i, '<svg xmlns="http://www.w3.org/2000/svg"')

  if (!/^<svg(?:\s|>)/i.test(sanitized) || !/<\/svg>$/i.test(sanitized)) return null
  if ((sanitized.match(/<svg\b/gi)?.length ?? 0) !== 1) return null
  if (!/<(?:path|circle|ellipse|rect|line|polyline|polygon)\b/i.test(sanitized)) return null
  if (/\burl\s*\(/i.test(sanitized)) return null

  return sanitized
}

export const CONTACT_WIDGET_ICON_OPTIONS = [
  { value: "message-circle", label: "Сообщение" },
  { value: "message-square", label: "Облачко" },
  { value: "messages-square", label: "Два сообщения" },
  { value: "send", label: "Отправить" },
  { value: "headset", label: "Поддержка" },
  { value: "phone", label: "Телефон" },
  { value: "telegram", label: "Telegram" },
] as const

export type ContactWidgetIcon = (typeof CONTACT_WIDGET_ICON_OPTIONS)[number]["value"]

export function isContactWidgetIcon(value: string): value is ContactWidgetIcon {
  return CONTACT_WIDGET_ICON_OPTIONS.some((option) => option.value === value)
}
