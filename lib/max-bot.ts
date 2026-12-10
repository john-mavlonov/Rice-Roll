export class MaxApiError extends Error {
  constructor(readonly status: number, readonly retryAfter: number = 0) {
    super(`MAX HTTP ${status}`)
  }
}

// Node 24 supplies the original JSON token to the reviver, including full 64-bit IDs.
export function parseMaxJson(text: string) {
  return JSON.parse(text, (key: string, value: unknown, context?: { source?: string }) => {
    if (["chat_id", "user_id", "marker"].includes(key) && typeof value === "number") {
      if (!context?.source && !Number.isSafeInteger(value)) throw new Error("Недостаточная точность ID MAX")
      return context?.source ?? String(value)
    }
    return value
  })
}

export async function maxRequest<T>(token: string, path: string, body?: object): Promise<T> {
  const response = await fetch(`https://platform-api2.max.ru${path}`, {
    method: body ? "POST" : "GET",
    headers: { Authorization: token, "Content-Type": "application/json" },
    body: body && JSON.stringify(body),
    signal: AbortSignal.timeout(path.startsWith("/updates") ? 26000 : 10000),
    redirect: "error", cache: "no-store",
  })
  if (!response.ok) throw new MaxApiError(response.status, Number(response.headers.get("retry-after")) || 0)
  return parseMaxJson(await response.text()) as T
}

export async function sendMaxText(token: string, chatId: string, text: string) {
  const data = await maxRequest<{ message: { body: { mid: string } } }>(token,
    `/messages?chat_id=${encodeURIComponent(chatId)}&disable_link_preview=true`, { text })
  return data.message.body.mid
}
