// Хелпер для JSON-ответов
import { NextResponse } from "next/server"
// Проверка, что запрос делает администратор
import { requireAdmin } from "@/lib/admin-auth"
// Запись событий в журнал
import { logAppEvent } from "@/lib/app-logger"
// Функции проверки и отправки тестового сообщения в Telegram
import { sendTelegramTestMessage, TelegramApiError, testTelegramConnection } from "@/lib/telegram"

// Маршрут всегда выполняется заново
export const dynamic = "force-dynamic"

// POST /api/admin/telegram/test — кнопка «Проверить Telegram» в админке
export async function POST() {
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
    const result = await testTelegramConnection()
    // Если токен или чат не заданы
    if (!result.configured) {
      // Записываем предупреждение
      await logAppEvent({ level: "WARN", category: "notifications", event: "telegram.test.not_configured", message: "Telegram test requested without both a bot token and chat ID.", route: "/api/admin/telegram/test", statusCode: 400 })
      // Отвечаем 400 с подсказкой
      return NextResponse.json({ error: "Добавьте токен бота и chat ID в настройках администратора." }, { status: 400, headers: { "Cache-Control": "no-store" } })
    }

    if (!result.orderNotificationsEnabled) {
      await logAppEvent({ level: "WARN", category: "notifications", event: "telegram.test.plugin_disabled", message: "Telegram test requested while the plugin is disabled.", route: "/api/admin/telegram/test", statusCode: 409 })
      return NextResponse.json({ error: "Сначала включите плагин Telegram." }, { status: 409, headers: { "Cache-Control": "no-store" } })
    }

    // Отправляем тестовое сообщение
    await sendTelegramTestMessage()
    // Записываем успех
    await logAppEvent({ level: "INFO", category: "notifications", event: "telegram.test.completed", message: "Telegram test message was sent.", route: "/api/admin/telegram/test", statusCode: 200 })
    // Возвращаем имя бота
    return NextResponse.json({ ok: true, botName: result.botName }, { headers: { "Cache-Control": "no-store" } })
  } catch (error) {
    const telegramError = error instanceof TelegramApiError ? error : null
    const telegramStatusCode = telegramError?.telegramStatusCode ?? null
    const statusCode = telegramStatusCode !== null && telegramStatusCode >= 400 && telegramStatusCode < 500 ? 400 : 502
    const message = telegramError
      ? `Telegram API: ${telegramError.message}`
      : error instanceof Error && error.name === "TimeoutError"
        ? "Telegram не ответил за 8 секунд. Проверьте соединение сервера с api.telegram.org."
        : error instanceof TypeError
          ? "Сервер не смог подключиться к api.telegram.org. Проверьте исходящее HTTPS-соединение."
          : "Не удалось отправить тестовое сообщение. Подробности записаны в журнал."

    await logAppEvent({ level: "ERROR", category: "notifications", event: "telegram.test.failed", message: "Telegram test message could not be sent.", route: "/api/admin/telegram/test", statusCode, metadata: { errorType: error instanceof Error ? error.name : "UnknownError", telegramStatusCode } })
    return NextResponse.json({ error: message }, { status: statusCode, headers: { "Cache-Control": "no-store" } })
  }
}
