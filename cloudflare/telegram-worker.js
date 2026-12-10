const TELEGRAM_API = "https://api.telegram.org"
const ALLOWED_METHODS = new Set(["getMe", "sendMessage"])
const RESPONSE_HEADERS = {
  "content-type": "application/json; charset=utf-8",
  "cache-control": "no-store",
}

function jsonResponse(body, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: RESPONSE_HEADERS })
}

function authorized(request, env) {
  return Boolean(env.CHECK_SECRET) && request.headers.get("Authorization") === `Bearer ${env.CHECK_SECRET}`
}

function authorizationError() {
  return jsonResponse({ ok: false, error_code: 401, description: "Worker secret is invalid.", relay_status: "rejected" }, 401)
}

async function checkTelegramReachability() {
  try {
    const response = await fetch(`${TELEGRAM_API}/`, { signal: AbortSignal.timeout(10000) })
    return jsonResponse({ ok: true, telegramHttpStatus: response.status })
  } catch (error) {
    return jsonResponse({ ok: false, errorType: error instanceof Error ? error.name : "UnknownError" }, 502)
  }
}

async function relayTelegramRequest(request) {
  const contentLength = Number(request.headers.get("content-length") || 0)
  if (contentLength > 24000) {
    return jsonResponse({ ok: false, error_code: 413, description: "Request is too large.", relay_status: "rejected" }, 413)
  }

  const payload = await request.json().catch(() => null)
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    return jsonResponse({ ok: false, error_code: 400, description: "Invalid request body.", relay_status: "rejected" }, 400)
  }

  const { botToken, method, body } = payload
  if (typeof botToken !== "string" || !/^\d+:[A-Za-z0-9_-]{20,}$/.test(botToken)) {
    return jsonResponse({ ok: false, error_code: 400, description: "Invalid bot token format.", relay_status: "rejected" }, 400)
  }
  if (typeof method !== "string" || !ALLOWED_METHODS.has(method)) {
    return jsonResponse({ ok: false, error_code: 400, description: "Telegram method is not allowed.", relay_status: "rejected" }, 400)
  }
  if (method === "sendMessage") {
    const chatId = body?.chat_id
    if ((!Number.isSafeInteger(chatId) && typeof chatId !== "string") || typeof body?.text !== "string" || !body.text.length || Array.from(body.text).length > 4096) {
      return jsonResponse({ ok: false, error_code: 400, description: "Invalid sendMessage payload.", relay_status: "rejected" }, 400)
    }
  }

  try {
    const response = await fetch(`${TELEGRAM_API}/bot${botToken}/${method}`, {
      method: method === "getMe" ? "GET" : "POST",
      headers: method === "sendMessage" ? { "content-type": "application/json" } : undefined,
      body: method === "sendMessage" ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(10000),
    })
    const responseBody = await response.text()
    return new Response(responseBody, {
      status: response.status,
      headers: { ...RESPONSE_HEADERS, "x-telegram-relay": "upstream" },
    })
  } catch (error) {
    return jsonResponse({
      ok: false,
      error_code: 502,
      relay_status: "unknown",
      description: error instanceof Error && error.name === "TimeoutError"
        ? "Telegram API request timed out in the Worker."
        : "Worker could not reach the Telegram API.",
    }, 502)
  }
}

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url)

    if (request.method === "GET" && pathname === "/health") {
      return jsonResponse({ ok: true })
    }

    if (request.method !== "POST" || !["/telegram-check", "/telegram"].includes(pathname)) {
      return new Response("Not found", { status: 404, headers: { "cache-control": "no-store" } })
    }

    if (!authorized(request, env)) return authorizationError()
    if (pathname === "/telegram-check") return checkTelegramReachability()
    return relayTelegramRequest(request)
  },
}
