import { NextResponse } from "next/server"
import { requireAdmin } from "@/lib/admin-auth"
import { sendTelegramTestMessage, testTelegramConnection } from "@/lib/telegram"

export const dynamic = "force-dynamic"

export async function POST() {
  try {
    await requireAdmin()
  } catch {
    return NextResponse.json({ error: "Требуется вход администратора." }, { status: 401 })
  }

  try {
    const result = await testTelegramConnection()
    if (!result.configured) {
      return NextResponse.json({ error: "Задайте TELEGRAM_BOT_TOKEN и TELEGRAM_CHAT_ID в окружении приложения." }, { status: 400 })
    }

    await sendTelegramTestMessage()
    return NextResponse.json({ ok: true, botName: result.botName })
  } catch {
    return NextResponse.json({ error: "Не удалось связаться с Telegram. Проверьте токен и chat ID." }, { status: 502 })
  }
}
