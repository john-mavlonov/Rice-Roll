type MoneyLike = string | number | { toString(): string }

export function formatPrice(value: MoneyLike) {
  const amount = Number(value)
  return new Intl.NumberFormat("ru-RU", {
    style: "currency",
    currency: "RUB",
    maximumFractionDigits: Number.isInteger(amount) ? 0 : 2,
  }).format(Number.isFinite(amount) ? amount : 0)
}

export function toCents(value: MoneyLike) {
  const normalized = String(value).trim().replace(",", ".")
  const [whole = "0", fraction = ""] = normalized.split(".")
  const cents = Number((fraction + "00").slice(0, 2))
  const rubles = Number(whole)
  if (!Number.isSafeInteger(rubles) || !Number.isSafeInteger(cents)) {
    throw new Error("Invalid money amount")
  }
  return rubles * 100 + cents
}

export function fromCents(value: number) {
  return `${Math.floor(value / 100)}.${String(value % 100).padStart(2, "0")}`
}

export function formatDate(value: Date | string, timeZone = "Europe/Moscow") {
  return new Intl.DateTimeFormat("ru-RU", { dateStyle: "medium", timeZone }).format(new Date(value))
}

export function formatDateTime(value: Date | string, timeZone = "Europe/Moscow") {
  return new Intl.DateTimeFormat("ru-RU", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone,
  }).format(new Date(value))
}

export function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (character) => {
    const entities: Record<string, string> = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    }
    return entities[character]
  })
}
