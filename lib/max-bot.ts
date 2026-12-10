import { ORDER_NOTIFICATION_MAX_LENGTH } from "@/lib/telegram-template"

export class MaxApiError extends Error {
  constructor(readonly status: number, readonly retryAfter: number = 0, detail?: string) {
    super(detail ? `MAX HTTP ${status}: ${detail}` : `MAX HTTP ${status}`)
    this.name = "MaxApiError"
  }
}

export function parseMaxJson(text: string) {
  return JSON.parse(text, (key: string, value: unknown, context?: { source?: string }) => {
    if (["chat_id", "user_id", "marker"].includes(key) && typeof value === "number") {
      if (!context?.source && !Number.isSafeInteger(value)) throw new Error("Недостаточная точность ID MAX")
      return context?.source ?? String(value)
    }
    return value
  })
}

function getRetryAfterSeconds(header: string | null) {
  if (!header) return 0
  const seconds = Number(header)
  if (Number.isFinite(seconds) && seconds > 0) return seconds
  const date = Date.parse(header)
  return Number.isFinite(date) ? Math.max(0, (date - Date.now()) / 1000) : 0
}

export async function maxRequest<T>(token: string, path: string, body?: object): Promise<T> {
  const response = await fetch(`https://platform-api2.max.ru${path}`, {
    method: body ? "POST" : "GET",
    headers: { Authorization: token, "Content-Type": "application/json" },
    body: body && JSON.stringify(body),
    signal: AbortSignal.timeout(path.startsWith("/updates") ? 26000 : 10000),
    redirect: "error", cache: "no-store",
  })
  const raw = await response.text()
  let payload: unknown = null
  try {
    payload = raw ? parseMaxJson(raw) : null
  } catch {
    if (response.ok) throw new MaxApiError(502, 0, "MAX вернул некорректный JSON")
  }
  const object = payload && typeof payload === "object" ? payload as Record<string, unknown> : null
  const rejected = object?.success === false
  if (!response.ok || rejected) {
    let detail = raw
    if (object) {
      const code = typeof object.code === "string" ? object.code : ""
      const candidate = object.message ?? object.description ?? object.error
      const message = typeof candidate === "string" ? candidate : ""
      if (code || message) detail = [code, message].filter(Boolean).join(": ")
    }
    detail = detail.replaceAll(token, "[токен скрыт]").slice(0, 300)
    throw new MaxApiError(response.ok ? 400 : response.status, getRetryAfterSeconds(response.headers.get("retry-after")), detail)
  }
  if (payload === null) throw new MaxApiError(502, 0, "MAX вернул пустой ответ")
  return payload as T
}

const MAX_CHAT_SEND_INTERVAL_MS = 550
const MAX_CHAT_LEASE_SAFETY_MS = 15_000
const maxChatQueues = new Map<string, Promise<void>>()
const lastMaxChatRequestAt = new Map<string, number>()

async function withMaxChatRateLimit<T>(chatId: string, send: () => Promise<T>, deadlineMs?: number): Promise<T> {
  const previous = maxChatQueues.get(chatId) ?? Promise.resolve()
  let release!: () => void
  const turn = new Promise<void>(resolve => { release = resolve })
  maxChatQueues.set(chatId, turn)
  await previous.catch(() => undefined)
  try {
    if (deadlineMs && Date.now() >= deadlineMs - MAX_CHAT_LEASE_SAFETY_MS) {
      throw new MaxApiError(429, 5, "Очередь отправки в MAX перегружена; отправка перенесена на следующую попытку")
    }
    const elapsed = Date.now() - (lastMaxChatRequestAt.get(chatId) ?? 0)
    if (elapsed < MAX_CHAT_SEND_INTERVAL_MS) {
      await new Promise(resolve => setTimeout(resolve, MAX_CHAT_SEND_INTERVAL_MS - elapsed))
    }
    if (deadlineMs && Date.now() >= deadlineMs - MAX_CHAT_LEASE_SAFETY_MS) {
      throw new MaxApiError(429, 5, "Очередь отправки в MAX перегружена; отправка перенесена на следующую попытку")
    }
    lastMaxChatRequestAt.set(chatId, Date.now())
    return await send()
  } finally {
    release()
    if (maxChatQueues.get(chatId) === turn) maxChatQueues.delete(chatId)
  }
}

export async function sendMaxText(token: string, chatId: string, text: string, deadlineMs?: number) {
  if (Array.from(text).length > ORDER_NOTIFICATION_MAX_LENGTH) {
    throw new MaxApiError(400, 0, `Текст превышает общий лимит ${ORDER_NOTIFICATION_MAX_LENGTH} символов`)
  }
  return withMaxChatRateLimit(chatId, async () => {
    const data = await maxRequest<{ message?: { body?: { mid?: string } } }>(token,
      `/messages?chat_id=${encodeURIComponent(chatId)}&disable_link_preview=true`, { text })
    const messageId = data.message?.body?.mid
    if (typeof messageId !== "string" || !messageId) {
      throw new MaxApiError(502, 0, "Успешный ответ не содержит ID отправленного сообщения")
    }
    return messageId
  }, deadlineMs)
}
