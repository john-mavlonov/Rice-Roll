import { NextResponse } from "next/server"
import { requireAdmin } from "@/lib/admin-auth"
import { logAppEvent } from "@/lib/app-logger"
import { sendTelegramTestMessage, testTelegramConnection } from "@/lib/telegram"

export const dynamic = "force-dynamic"

export async function POST() {
  try {
    await requireAdmin()
  } catch {
    return NextResponse.json({ error: "Требуется вход администратора." }, { status: 401, headers: { "Cache-Control": "no-store" } })
  }

  try {
    const result = await testTelegramConnection()
    if (!result.configured) {
      await logAppEvent({ level: "WARN", category: "notifications", event: "telegram.test.not_configured", message: "Telegram test requested without both a bot token and chat ID.", route: "/api/admin/telegram/test", statusCode: 400 })
      return NextResponse.json({ error: "Добавьте токен бота и chat ID в настройках администратора." }, { status: 400, headers: { "Cache-Control": "no-store" } })
    }

    await sendTelegramTestMessage()
    await logAppEvent({ level: "INFO", category: "notifications", event: "telegram.test.completed", message: "Telegram test message was sent.", route: "/api/admin/telegram/test", statusCode: 200 })
    return NextResponse.json({ ok: true, botName: result.botName }, { headers: { "Cache-Control": "no-store" } })
  } catch (error) {
    await logAppEvent({ level: "ERROR", category: "notifications", event: "telegram.test.failed", message: "Telegram test message could not be sent.", route: "/api/admin/telegram/test", statusCode: error instanceof Error && "statusCode" in error && typeof error.statusCode === "number" ? error.statusCode : 502, metadata: { errorType: error instanceof Error ? error.name : "UnknownError" } })
    return NextResponse.json({ error: "Не удалось связаться с Telegram. Подробности сохранены в журнале." }, { status: 502, headers: { "Cache-Control": "no-store" } })
  }
}
