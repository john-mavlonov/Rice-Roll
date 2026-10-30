"use client"

import { useState } from "react"
import { LoaderCircle, Send } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"

export function TelegramTestButton({ configured }: { configured: boolean }) {
  const [pending, setPending] = useState(false)
  const test = async () => {
    setPending(true)
    try {
      const response = await fetch("/api/admin/telegram/test", { method: "POST" })
      const result = await response.json() as { ok?: boolean; botName?: string; error?: string }
      if (!response.ok || !result.ok) throw new Error(result.error || "Проверка не прошла")
      toast.success("Соединение с Telegram работает", { description: result.botName ? `Бот: ${result.botName}` : undefined })
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Не удалось проверить соединение")
    } finally {
      setPending(false)
    }
  }
  return <Button type="button" variant="outline" className="rounded-full" disabled={!configured || pending} onClick={test}>{pending ? <LoaderCircle data-icon="inline-start" className="animate-spin" aria-hidden="true" /> : <Send data-icon="inline-start" aria-hidden="true" />}Проверить Telegram</Button>
}
