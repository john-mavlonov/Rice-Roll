// Хелпер для JSON-ответов
import { NextResponse } from "next/server"
// Проверка, что запрос делает администратор
import { requireAdmin } from "@/lib/admin-auth"
// Запись событий в журнал
import { logAppEvent } from "@/lib/app-logger"
// Функции проверки и отправки тестового сообщения в Telegram
import { sendTelegramTestMessage, TelegramApiError, TelegramTransportError, testTelegramConnection } from "@/lib/telegram"

// Маршрут всегда выполняется заново
export const dynamic = "force-dynamic"

// POST /api/admin/telegram/test — кнопка «Проверить Telegram» в админке
export async function POST(request: Request) {
  // Сначала убеждаемся, что пользователь — администратор
  try {
    // Бросает ошибку, если нет входа
    await requireAdmin()
  } catch {
    // Отвечаем 401 «требуется вход»
    return NextResponse.json({ error: "Требуется вход администратора." }, { status: 401, headers: { "Cache-Control": "no-store" } })
  }

  // Выполняем проверку подключения
  try {
    // Узнаём, настроен ли бот
    const workerId = new URL(request.url).searchParams.get("workerId") || undefined
    const result = await testTelegramConnection(workerId)
    // Если токен или чат не заданы
    if (!result.configured) {
      // Записываем предупреждение
      await logAppEvent({ level: "WARN", category: "notifications", event: "telegram.test.not_configured", message: "Telegram test requested without both a bot token and chat ID.", route: "/api/admin/telegram/test", statusCode: 400 })
      // Отвечаем 400 с подсказкой
      return NextResponse.json({ error: "Добавьте токен бота, chat ID и настройки выбранного способа отправки." }, { status: 400, headers: { "Cache-Control": "no-store" } })
    }

    if (new URL(request.url).searchParams.get("mode") === "connection") return NextResponse.json(result.configured ? { ok: true, botName: result.botName } : { ok: false })

    if (!result.orderNotificationsEnabled) {
      await logAppEvent({ level: "WARN", category: "notifications", event: "telegram.test.plugin_disabled", message: "Telegram test requested while the plugin is disabled.", route: "/api/admin/telegram/test", statusCode: 409 })
      return NextResponse.json({ error: "Сначала включите плагин Telegram." }, { status: 409, headers: { "Cache-Control": "no-store" } })
    }

    // Отправляем тестовое сообщение
    await sendTelegramTestMessage(workerId)
    // Записываем успех
    await logAppEvent({ level: "INFO", category: "notifications", event: "telegram.test.completed", message: "Telegram test message was sent.", route: "/api/admin/telegram/test", statusCode: 200 })
    // Возвращаем имя бота
    return NextResponse.json({ ok: true, botName: result.botName }, { headers: { "Cache-Control": "no-store" } })
  } catch (error) {
    const telegramError = error instanceof TelegramApiError ? error : null
    const telegramStatusCode = telegramError?.telegramStatusCode ?? null
    const transportError = error instanceof TelegramTransportError ? error : null
    const isTemplateOrConfigError = !telegramError && !transportError && error instanceof Error && Boolean(error.message)
    const errorType = transportError?.errorType ?? (error instanceof Error ? error.name : "UnknownError")
    const statusCode = isTemplateOrConfigError
      ? 400
      : telegramStatusCode !== null && telegramStatusCode >= 400 && telegramStatusCode < 500
        ? 400
        : 502
    const timedOut = errorType === "TimeoutError"
    const message = telegramError
      ? `Telegram API: ${telegramError.message}`
      : transportError?.transport === "CLOUDFLARE_WORKER"
        ? errorType === "DELIVERY_UNKNOWN"
          ? "Результат отправки неизвестен. Проверьте чат перед повтором."
          : "Нет доступных совместимых Worker. Проверьте URL, ключ и журнал."
        : timedOut
          ? "Telegram не ответил за 8 секунд. Проверьте исходящее HTTPS-соединение сервера с api.telegram.org."
          : transportError
            ? "Сервер не смог подключиться к api.telegram.org. Проверьте исходящее HTTPS-соединение."
            : isTemplateOrConfigError
              ? error.message
              : "Не удалось отправить тестовое сообщение. Подробности записаны в журнал."

    await logAppEvent({ level: "ERROR", category: "notifications", event: "telegram.test.failed", message: "Telegram test message could not be sent.", route: "/api/admin/telegram/test", statusCode, metadata: { errorType, telegramStatusCode } })
    return NextResponse.json({ error: message }, { status: statusCode, headers: { "Cache-Control": "no-store" } })
  }
}
