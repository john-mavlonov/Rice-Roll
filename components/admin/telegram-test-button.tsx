// Компонент интерактивный: работает в браузере
"use client"

// Хук состояния
import { useState } from "react"
// Иконки: загрузка и отправка
import { LoaderCircle, Send } from "lucide-react"
// Всплывающие уведомления
import { toast } from "sonner"
// Кнопка
import { Button } from "@/components/ui/button"

// Кнопка проверки соединения с Telegram; configured=false отключает её
export function TelegramTestButton({ configured, connectionOnly = false, workerId }: { configured: boolean; connectionOnly?: boolean; workerId?: string }) {
  // Идёт ли проверка
  const [pending, setPending] = useState(false)
  // Запрашивает у сервера проверку бота
  const test = async () => {
    setPending(true)
    try {
      const params = new URLSearchParams()
      if (connectionOnly) params.set("mode", "connection")
      if (workerId) params.set("workerId", workerId)
      const response = await fetch("/api/admin/telegram/test?" + params, { method: "POST" })
      const result = await response.json() as { ok?: boolean; botName?: string; error?: string }
      // Любой неуспешный ответ превращаем в ошибку с понятным текстом
      if (!response.ok || !result.ok) throw new Error(result.error || "Проверка не прошла")
      toast.success(connectionOnly ? "Соединение с Telegram работает" : "Тестовый заказ отправлен", { description: result.botName ? `Бот: ${result.botName}` : undefined })
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Не удалось проверить соединение")
    } finally {
      setPending(false)
    }
  }
  // Кнопка неактивна, если бот не настроен или проверка уже идёт
  return <Button type="button" variant="outline" className="rounded-full" disabled={!configured || pending} onClick={test}>{pending ? <LoaderCircle data-icon="inline-start" className="animate-spin" aria-hidden="true" /> : <Send data-icon="inline-start" aria-hidden="true" />}{connectionOnly ? "Проверить подключение" : "Тестовый заказ"}</Button>
}
