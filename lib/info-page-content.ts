import sanitizeHtml from "sanitize-html"

const allowedTags = ["p", "br", "h2", "h3", "strong", "b", "em", "i", "u", "s", "ul", "ol", "li", "a", "span", "blockquote"]
const richTextTagPattern = /<\/?(?:p|br|h[2-3]|strong|b|em|i|u|s|ul|ol|li|a|span|blockquote)\b/i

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
    span: ["style"],
  },
  allowedStyles: {
    span: {
      color: [/^#[0-9a-f]{3,8}$/i, /^rgb\(\s*\d+\s*,\s*\d+\s*,\s*\d+\s*\)$/i],
      "font-size": [/^(12|14|16|18|24|32|48)px$/],
    },
  },
  allowedSchemes: ["http", "https", "mailto", "tel"],
  allowProtocolRelative: false,
  transformTags: {
    a: (_tagName, attributes) => ({
      tagName: "a",
      attribs: { ...attributes, target: "_blank", rel: "noopener noreferrer" },
    }),
  },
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
