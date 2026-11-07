// Компонент интерактивный: работает в браузере
"use client"

// Хуки: побочные эффекты и состояние
import { useEffect, useState } from "react"
// SWR: запрос данных с кэшем
import useSWR from "swr"
// Иконки: галочка, загрузка, метка на карте
import { Check, LoaderCircle, MapPin } from "lucide-react"
// Поле ввода
import { Input } from "@/components/ui/input"
// Тип одного варианта адреса
import type { AddressSuggestion } from "@/lib/geo"

// Ответ сервера: настроен ли Яндекс, список подсказок и возможная ошибка
type SuggestionResponse = { configured: boolean; suggestions: AddressSuggestion[]; error?: string }
// Функция загрузки подсказок по адресу запроса
const fetcher = async (url: string): Promise<SuggestionResponse> => {
  // no-store: подсказки не кэшируются браузером
  const response = await fetch(url, { cache: "no-store" })
  const result = await response.json() as SuggestionResponse
  // Если сервер ответил ошибкой — показываем её текст
  if (!response.ok) throw new Error(result.error || "Не удалось получить подсказки адреса.")
  return result
}

// Поле адреса с выпадающим списком подсказок от Яндекса
export function AddressAutocomplete({ id, value, onChange, onBlur, disabled }: { id: string; value: string; onChange: (value: string) => void; onBlur?: (value: string) => void; disabled?: boolean }) {
  // Текст, который сейчас набран в поле
  const [query, setQuery] = useState(value)
  // Текст, по которому реально идёт поиск (с задержкой, чтобы не спамить сервер)
  const [debouncedQuery, setDebouncedQuery] = useState(value)
  // Открыт ли выпадающий список
  const [open, setOpen] = useState(false)

  // Если родитель изменил значение — синхронизируем поле
  useEffect(() => {
    setQuery(value)
  }, [value])

  // Debounce: ждём 350 мс после последнего символа, затем обновляем поисковый запрос
  useEffect(() => {
    const timeout = window.setTimeout(() => setDebouncedQuery(query), 350)
    // Если пользователь продолжил печатать — отменяем таймер
    return () => window.clearTimeout(timeout)
  }, [query])

  // Ищем только от трёх символов; null отключает запрос
  const key = debouncedQuery.trim().length >= 3 ? `/api/address-suggestions?q=${encodeURIComponent(debouncedQuery.trim())}` : null
  const { data, isLoading, error } = useSWR<SuggestionResponse>(key, fetcher, { dedupingInterval: 30_000, revalidateOnFocus: false, shouldRetryOnError: false })
  // Список подсказок (пустой, пока данных нет)
  const suggestions = data?.suggestions ?? []

  // Выбор варианта: подставляем адрес в поле и закрываем список
  const choose = (suggestion: AddressSuggestion) => {
    setQuery(suggestion.label)
    onChange(suggestion.label)
    setOpen(false)
  }

  return (
    <div className="relative">
      <Input
        id={id}
        type="text"
        autoComplete="street-address"
        value={query}
        disabled={disabled}
        // Атрибуты доступности: поле с автодополнением
        aria-autocomplete="list"
        aria-expanded={open && suggestions.length > 0}
        aria-controls={`${id}-suggestions`}
        // При фокусе открываем список
        onFocus={() => setOpen(true)}
        // При уходе закрываем с небольшой задержкой, чтобы успел сработать клик по варианту
        onBlur={(event) => {
          onBlur?.(event.currentTarget.value)
          window.setTimeout(() => setOpen(false), 150)
        }}
        onChange={(event) => {
          setQuery(event.target.value)
          onChange(event.target.value)
          setOpen(true)
        }}
        onKeyDown={(event) => {
          // Во время ввода через IME (китайский, японский) Enter не трогаем
          if (event.nativeEvent.isComposing || event.keyCode === 229) return
          // Escape закрывает список
          if (event.key === "Escape") setOpen(false)
          // Enter выбирает первую подсказку
          if (event.key === "Enter" && open && suggestions[0]) {
            event.preventDefault()
            choose(suggestions[0])
          }
        }}
        placeholder="Улица, дом, квартира"
      />
      {/* Выпадающий блок показываем, когда есть что показать: подсказки, загрузка или сообщение */}
      {open && query.trim().length >= 3 && (suggestions.length > 0 || isLoading || data?.configured === false || data?.error || error) && (
        <div className="absolute inset-x-0 top-[calc(100%+0.4rem)] z-20 overflow-hidden rounded-2xl border border-border bg-popover p-1 shadow-xl">
          {/* Идёт поиск */}
          {isLoading && <p className="flex items-center gap-2 px-3 py-2 text-xs text-muted-foreground"><LoaderCircle className="animate-spin" aria-hidden="true" />Ищем адреса…</p>}
          {/* Ключ Яндекса не настроен — вводим вручную */}
          {!isLoading && data?.configured === false && <p className="px-3 py-2 text-xs leading-5 text-muted-foreground">Подсказки появятся после настройки Яндекс API в админке. Можно продолжить ввод вручную.</p>}
          {/* Ошибка запроса */}
          {!isLoading && (error || data?.error) && <p role="alert" className="px-3 py-2 text-xs leading-5 text-destructive">{error instanceof Error ? error.message : data?.error}</p>}
          {/* Список подсказок */}
          {!isLoading && suggestions.length > 0 && (
            <ul id={`${id}-suggestions`} role="listbox" aria-label="Варианты адреса">
              {suggestions.map((suggestion, index) => (
                <li key={`${suggestion.label}-${index}`} role="presentation">
                  {/* onMouseDown + preventDefault не даёт полю потерять фокус до клика */}
                  <button type="button" role="option" aria-selected={suggestion.label === value} onMouseDown={(event) => event.preventDefault()} onClick={() => choose(suggestion)} className="flex w-full items-start gap-2 rounded-xl px-3 py-2.5 text-left text-xs transition hover:bg-secondary hover:text-secondary-foreground focus-visible:bg-secondary focus-visible:text-secondary-foreground focus-visible:outline-none">
                    {/* Галочка у выбранного адреса, иначе метка на карте */}
                    {suggestion.label === value ? <Check aria-hidden="true" /> : <MapPin aria-hidden="true" />}
                    <span>{suggestion.label}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  )
}
