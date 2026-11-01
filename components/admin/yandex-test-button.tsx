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
      const response = await fetch("/api/admin/yandex/test", { method: "POST", cache: "no-store" })
      const result = await response.json() as {
        ok?: boolean
        configured?: boolean
        geosuggest?: { ok: boolean; statusCode: number | null; resultCount: number }
        geocoder?: { ok: boolean; statusCode: number | null; coordinatesFound: boolean }
        error?: string
      }
      if (!response.ok || !result.configured) throw new Error(result.error || "Проверка Яндекса не прошла")

      if (result.geosuggest?.ok && result.geocoder?.ok) {
        toast.success("Geosuggest и Geocoder работают", { description: `Подсказок в тесте: ${result.geosuggest.resultCount}` })
      } else if (result.geosuggest?.ok) {
        toast.warning("Подсказки работают, Geocoder отклоняет запрос", {
          description: `Geosuggest: ${result.geosuggest.statusCode}. Geocoder: ${result.geocoder?.statusCode ?? "нет ответа"}. Включите Geocoder API для ключа; пока адреса проверяются вручную.`,
        })
      } else {
        toast.error("Проверка Geosuggest не прошла", {
          description: `HTTP ${result.geosuggest?.statusCode ?? "нет ответа"}. Подробности сохранены в журнале.`,
        })
      }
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
