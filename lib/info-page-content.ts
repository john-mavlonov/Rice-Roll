import sanitizeHtml from "sanitize-html"

const allowedTags = ["p", "br", "h2", "h3", "strong", "b", "em", "i", "u", "s", "ul", "ol", "li", "a", "span", "blockquote", "img"]
const richTextTagPattern = /<\/?(?:p|br|h[2-3]|strong|b|em|i|u|s|ul|ol|li|a|span|blockquote|img)\b/i

function escapeHtml(value: string) {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&#39;")
}

function plainTextToHtml(value: string) {
  return value
    .split(/\n{2,}/)
    .map((block) => block.trim())
    .filter(Boolean)
    .map((block) => {
      const heading = block.startsWith("## ")
      const text = escapeHtml(heading ? block.slice(3) : block).replace(/\n/g, "<br>")
      return heading ? `<h2>${text}</h2>` : `<p>${text}</p>`
    })
    .join("")
}

const sanitizeOptions: sanitizeHtml.IOptions = {
  allowedTags,
  allowedAttributes: {
    a: ["href", "target", "rel"],
    p: ["style"],
    h2: ["style"],
    h3: ["style"],
    span: ["style"],
    img: ["src", "alt", "data-image-width", "data-image-align", "style"],
  },
  allowedStyles: {
    p: { "text-align": [/^(left|center|right)$/] },
    h2: { "text-align": [/^(left|center|right)$/] },
    h3: { "text-align": [/^(left|center|right)$/] },
    span: {
      color: [/^#[0-9a-f]{3,8}$/i, /^rgb\(\s*\d+\s*,\s*\d+\s*,\s*\d+\s*\)$/i],
      "font-size": [/^(?:[8-9]|[1-8]\d|9[0-6])px$/],
    },
    img: { width: [/^(?:[1-9]\d?|100)%$/] },
  },

  allowedSchemes: ["http", "https", "mailto", "tel"],
  allowedSchemesByTag: { img: ["https"] },
  allowProtocolRelative: false,
  transformTags: {
    a: (_tagName, attributes) => ({
      tagName: "a",
      attribs: { ...attributes, target: "_blank", rel: "noopener noreferrer" },
    }),
    img: (_tagName, attributes) => {
      const source = attributes.src ?? ""
      const localSource = /^\/(?:uploads|images)\/[A-Za-z0-9._/-]+$/.test(source) && !source.includes("..")
      const width = Number(attributes["data-image-width"])
      const safeWidth = Number.isInteger(width) && width >= 1 && width <= 100 ? String(width) : "100"
      const alignments = ["left", "center", "right"]
      return {
        tagName: "img",
        attribs: {
          ...(localSource ? { src: source } : {}),
          alt: (attributes.alt ?? "").slice(0, 180),
          "data-image-width": safeWidth,
          ...(alignments.includes(attributes["data-image-align"] ?? "") ? { "data-image-align": attributes["data-image-align"] } : { "data-image-align": "center" }),
          style: `width: ${safeWidth}%`,
        },
      }
    },
  },
  exclusiveFilter: (frame) => frame.tag === "img" && !frame.attribs.src,
}

export function sanitizeInfoPageContent(value: string) {
  const source = richTextTagPattern.test(value) ? value : plainTextToHtml(value)
  return sanitizeHtml(source, sanitizeOptions).trim()
}

export function getInfoPageTextLength(value: string) {
  return sanitizeHtml(value, { allowedTags: [], allowedAttributes: {} }).trim().length
}

export function toInfoPageEditorHtml(value: string) {
  return sanitizeInfoPageContent(value)
}
