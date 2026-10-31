"use client"

import { useState } from "react"
import { LoaderCircle, MapPin } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"

export function YandexTestButton({ configured }: { configured: boolean }) {
  const [pending, setPending] = useState(false)

  const test = async () => {
    setPending(true)
    try {
      const response = await fetch("/api/admin/yandex/test", { method: "POST" })
      const result = await response.json() as { ok?: boolean; suggestionCount?: number; error?: string }
      if (!response.ok || !result.ok) throw new Error(result.error || "Проверка Яндекса не прошла")
      toast.success("Яндекс API подключён", { description: `Подсказок в тестовом запросе: ${result.suggestionCount ?? 0}` })
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Не удалось проверить Яндекс API")
    } finally {
      setPending(false)
    }
  }

  return (
    <Button type="button" variant="outline" className="rounded-full" disabled={!configured || pending} onClick={test}>
      {pending ? <LoaderCircle data-icon="inline-start" className="animate-spin" aria-hidden="true" /> : <MapPin data-icon="inline-start" aria-hidden="true" />}
      {pending ? "Проверяем…" : "Проверить Яндекс"}
    </Button>
  )
}
