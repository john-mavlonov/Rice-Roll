"use client"

import { useEffect, useState } from "react"
import useSWR from "swr"
import { Check, LoaderCircle, MapPin } from "lucide-react"
import { Input } from "@/components/ui/input"
import type { AddressSuggestion } from "@/lib/geo"

type SuggestionResponse = { configured: boolean; suggestions: AddressSuggestion[]; error?: string }
const fetcher = async (url: string): Promise<SuggestionResponse> => {
  const response = await fetch(url, { cache: "no-store" })
  const result = await response.json() as SuggestionResponse
  if (!response.ok) throw new Error(result.error || "Не удалось получить подсказки адреса.")
  return result
}

export function AddressAutocomplete({ id, value, onChange, disabled }: { id: string; value: string; onChange: (value: string) => void; disabled?: boolean }) {
  const [query, setQuery] = useState(value)
  const [debouncedQuery, setDebouncedQuery] = useState(value)
  const [open, setOpen] = useState(false)

  useEffect(() => {
    setQuery(value)
  }, [value])

  useEffect(() => {
    const timeout = window.setTimeout(() => setDebouncedQuery(query), 350)
    return () => window.clearTimeout(timeout)
  }, [query])

  const key = debouncedQuery.trim().length >= 3 ? `/api/address-suggestions?q=${encodeURIComponent(debouncedQuery.trim())}` : null
  const { data, isLoading, error } = useSWR<SuggestionResponse>(key, fetcher, { dedupingInterval: 30_000, revalidateOnFocus: false, shouldRetryOnError: false })
  const suggestions = data?.suggestions ?? []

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
        aria-autocomplete="list"
        aria-expanded={open && suggestions.length > 0}
        aria-controls={`${id}-suggestions`}
        onFocus={() => setOpen(true)}
        onBlur={() => window.setTimeout(() => setOpen(false), 150)}
        onChange={(event) => {
          setQuery(event.target.value)
          onChange(event.target.value)
          setOpen(true)
        }}
        onKeyDown={(event) => {
          if (event.nativeEvent.isComposing || event.keyCode === 229) return
          if (event.key === "Escape") setOpen(false)
          if (event.key === "Enter" && open && suggestions[0]) {
            event.preventDefault()
            choose(suggestions[0])
          }
        }}
        placeholder="Улица, дом, квартира"
      />
      {open && query.trim().length >= 3 && (suggestions.length > 0 || isLoading || data?.configured === false || data?.error || error) && (
        <div className="absolute inset-x-0 top-[calc(100%+0.4rem)] z-20 overflow-hidden rounded-2xl border border-border bg-popover p-1 shadow-xl">
          {isLoading && <p className="flex items-center gap-2 px-3 py-2 text-xs text-muted-foreground"><LoaderCircle className="animate-spin" aria-hidden="true" />Ищем адреса…</p>}
          {!isLoading && data?.configured === false && <p className="px-3 py-2 text-xs leading-5 text-muted-foreground">Подсказки появятся после настройки Яндекс API в админке. Можно продолжить ввод вручную.</p>}
          {!isLoading && (error || data?.error) && <p role="alert" className="px-3 py-2 text-xs leading-5 text-destructive">{error instanceof Error ? error.message : data?.error}</p>}
          {!isLoading && suggestions.length > 0 && (
            <ul id={`${id}-suggestions`} role="listbox" aria-label="Варианты адреса">
              {suggestions.map((suggestion, index) => (
                <li key={`${suggestion.label}-${index}`} role="presentation">
                  <button type="button" role="option" aria-selected={suggestion.label === value} onMouseDown={(event) => event.preventDefault()} onClick={() => choose(suggestion)} className="flex w-full items-start gap-2 rounded-xl px-3 py-2.5 text-left text-xs transition hover:bg-secondary hover:text-secondary-foreground focus-visible:bg-secondary focus-visible:text-secondary-foreground focus-visible:outline-none">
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
