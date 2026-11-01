// Компонент интерактивный: работает в браузере
"use client"

// Хук состояния
import { useState } from "react"
// Иконки: загрузка и метка на карте
import { LoaderCircle, MapPin } from "lucide-react"
// Всплывающие уведомления
import { toast } from "sonner"
// Кнопка
import { Button } from "@/components/ui/button"

// Кнопка проверки ключа Яндекса; configured=false отключает её
export function YandexTestButton({ configured }: { configured: boolean }) {
  // Идёт ли проверка
  const [pending, setPending] = useState(false)

  // Запрашивает у сервера проверку подсказок и геокодера
  const test = async () => {
    setPending(true)
    try {
      // cache: "no-store" — всегда свежий результат
      const response = await fetch("/api/admin/yandex/test", { method: "POST", cache: "no-store" })
      const result = await response.json() as {
        ok?: boolean
        configured?: boolean
        geosuggest?: { ok: boolean; statusCode: number | null; resultCount: number }
        geocoder?: { ok: boolean; statusCode: number | null; coordinatesFound: boolean }
        error?: string
      }
      // Ключ не задан или сервер вернул ошибку
      if (!response.ok || !result.configured) throw new Error(result.error || "Проверка Яндекса не прошла")

      if (result.geosuggest?.ok && result.geocoder?.ok) {
        // Оба сервиса работают
        toast.success("Geosuggest и Geocoder работают", { description: `Подсказок в тесте: ${result.geosuggest.resultCount}` })
      } else if (result.geosuggest?.ok) {
        // Подсказки работают, а геокодер отклонил запрос: адреса придётся проверять вручную
        toast.warning("Подсказки работают, Geocoder отклоняет запрос", {
          description: `Geosuggest: ${result.geosuggest.statusCode}. Geocoder: ${result.geocoder?.statusCode ?? "нет ответа"}. Включите Geocoder API для ключа; пока адреса проверяются вручную.`,
        })
      } else {
        // Не работают даже подсказки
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

  // Кнопка неактивна, если ключ не задан или проверка уже идёт
  return (
    <Button type="button" variant="outline" className="rounded-full" disabled={!configured || pending} onClick={test}>
      {pending ? <LoaderCircle data-icon="inline-start" className="animate-spin" aria-hidden="true" /> : <MapPin data-icon="inline-start" aria-hidden="true" />}
      {pending ? "Проверяем…" : "Проверить Яндекс"}
    </Button>
  )
}
