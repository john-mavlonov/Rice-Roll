"use client"

import { useEffect, useMemo, useRef, type KeyboardEvent } from "react"
import { CalendarDays, Clock3 } from "lucide-react"
import type { PublicWorkingHours } from "@/lib/storefront"
import { getPreorderTimesForDate } from "@/lib/schedule"

type WheelOption = { value: string; label: string; detail?: string }

type WheelColumnProps = {
  id: string
  label: string
  options: WheelOption[]
  value: string
  onChange: (value: string) => void
}

function WheelColumn({ id, label, options, value, onChange }: WheelColumnProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const optionRefs = useRef(new Map<string, HTMLDivElement>())
  const frameRef = useRef<number | null>(null)

  useEffect(() => {
    const container = containerRef.current
    const selected = optionRefs.current.get(value) ?? optionRefs.current.get(options[0]?.value ?? "")
    if (!container || !selected) return

    const containerBounds = container.getBoundingClientRect()
    const itemBounds = selected.getBoundingClientRect()
    const selectedTop = itemBounds.top - containerBounds.top + container.scrollTop
    container.scrollTop = selectedTop + selected.offsetHeight / 2 - container.clientHeight / 2
  }, [options, value])

  useEffect(() => () => {
    if (frameRef.current !== null) window.cancelAnimationFrame(frameRef.current)
  }, [])

  const selectNearest = () => {
    if (frameRef.current !== null) window.cancelAnimationFrame(frameRef.current)
    frameRef.current = window.requestAnimationFrame(() => {
      const container = containerRef.current
      if (!container || !options.length) return
      const center = container.getBoundingClientRect().top + container.clientHeight / 2
      let closest: { option: WheelOption; distance: number } | null = null

      for (const option of options) {
        const node = optionRefs.current.get(option.value)
        if (!node) continue
        const distance = Math.abs(node.getBoundingClientRect().top + node.offsetHeight / 2 - center)
        if (!closest || distance < closest.distance) closest = { option, distance }
      }

      if (closest && closest.option.value !== value) onChange(closest.option.value)
    })
  }

  const selectByKeyboard = (event: KeyboardEvent<HTMLDivElement>) => {
    if (!options.length) return
    const currentIndex = options.findIndex((option) => option.value === value)
    let nextIndex = currentIndex
    if (event.key === "ArrowDown") nextIndex = Math.min(options.length - 1, Math.max(0, currentIndex) + 1)
    else if (event.key === "ArrowUp") nextIndex = Math.max(0, (currentIndex < 0 ? 0 : currentIndex) - 1)
    else if (event.key === "Home") nextIndex = 0
    else if (event.key === "End") nextIndex = options.length - 1
    else return

    event.preventDefault()
    const nextOption = options[nextIndex]
    onChange(nextOption.value)
    optionRefs.current.get(nextOption.value)?.scrollIntoView({ block: "center", behavior: "smooth" })
  }

  return (
    <section aria-labelledby={`${id}-label`} className="min-w-0">
      <div className="mb-2 flex items-center gap-2">
        {id === "preorder-date" ? <CalendarDays aria-hidden="true" className="text-muted-foreground" /> : <Clock3 aria-hidden="true" className="text-muted-foreground" />}
        <h3 id={`${id}-label`} className="text-sm font-semibold">{label}</h3>
      </div>
      {options.length ? (
        <div className="relative h-64 overflow-hidden rounded-2xl border border-border bg-background">
          <div
            ref={containerRef}
            role="listbox"
            aria-label={label}
            aria-activedescendant={value ? `${id}-${value.replaceAll(":", "-")}` : undefined}
            tabIndex={0}
            onScroll={selectNearest}
            onKeyDown={selectByKeyboard}
            className="h-full snap-y snap-mandatory overflow-y-auto overscroll-contain py-24 outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {options.map((option) => (
              <div
                key={option.value}
                id={`${id}-${option.value.replaceAll(":", "-")}`}
                ref={(node) => {
                  if (node) optionRefs.current.set(option.value, node)
                  else optionRefs.current.delete(option.value)
                }}
                role="option"
                aria-selected={option.value === value}
                data-wheel-value={option.value}
                onClick={() => {
                  onChange(option.value)
                  optionRefs.current.get(option.value)?.scrollIntoView({ block: "center", behavior: "smooth" })
                }}
                className={`flex h-12 cursor-pointer snap-center flex-col items-center justify-center px-3 text-center transition-colors ${option.value === value ? "font-semibold text-foreground" : "text-muted-foreground hover:text-foreground"}`}
              >
                <span className="text-sm leading-5">{option.label}</span>
                {option.detail ? <span className="text-[11px] leading-4 text-muted-foreground">{option.detail}</span> : null}
              </div>
            ))}
          </div>
          <div aria-hidden="true" className="pointer-events-none absolute inset-x-2 top-1/2 h-12 -translate-y-1/2 rounded-xl border border-primary/20 bg-secondary/35" />
        </div>
      ) : (
        <div className="flex h-64 items-center justify-center rounded-2xl border border-dashed border-border bg-background px-5 text-center text-sm leading-relaxed text-muted-foreground">
          {id === "preorder-date" ? "В расписании пока нет доступных дней." : "Для выбранного дня нет свободных интервалов."}
        </div>
      )}
    </section>
  )
}

function parseMinutes(value: string) {
  const [hours, minutes] = value.split(":").map(Number)
  return hours * 60 + minutes
}

function formatDateOptions(minDate: string, maxDate: string, workingHours: PublicWorkingHours[], intervalMinutes: number, todayTime: string): WheelOption[] {
  const options: WheelOption[] = []
  const todayMinutes = parseMinutes(todayTime)
  const cursor = new Date(`${minDate}T12:00:00.000Z`)
  const end = new Date(`${maxDate}T12:00:00.000Z`)
  const dateFormatter = new Intl.DateTimeFormat("ru-RU", { day: "numeric", month: "long", timeZone: "UTC" })
  const weekdayFormatter = new Intl.DateTimeFormat("ru-RU", { weekday: "long", timeZone: "UTC" })
  const tomorrow = new Date(cursor)
  tomorrow.setUTCDate(tomorrow.getUTCDate() + 1)
  const tomorrowValue = tomorrow.toISOString().slice(0, 10)

  while (cursor <= end) {
    const dateValue = cursor.toISOString().slice(0, 10)
    const times = getPreorderTimesForDate(dateValue, workingHours, intervalMinutes).filter((time) => dateValue !== minDate || parseMinutes(time) > todayMinutes)

    if (times.length) {
      const dayLabel = dateValue === minDate ? "Сегодня" : dateValue === tomorrowValue ? "Завтра" : weekdayFormatter.format(cursor)
      options.push({ value: dateValue, label: dayLabel, detail: dateFormatter.format(cursor) })
    }

    cursor.setUTCDate(cursor.getUTCDate() + 1)
  }

  return options
}

export function PreorderWheelPicker({
  minDate,
  maxDate,
  todayTime,
  intervalMinutes,
  workingHours,
  selectedDate,
  selectedTime,
  onDateChange,
  onTimeChange,
}: {
  minDate: string
  maxDate: string
  todayTime: string
  intervalMinutes: number
  workingHours: PublicWorkingHours[]
  selectedDate: string
  selectedTime: string
  onDateChange: (date: string) => void
  onTimeChange: (time: string) => void
}) {
  const dateOptions = useMemo(
    () => formatDateOptions(minDate, maxDate, workingHours, intervalMinutes, todayTime),
    [minDate, maxDate, workingHours, intervalMinutes, todayTime],
  )
  const timeOptions = useMemo(() => {
    if (!selectedDate) return []
    return getPreorderTimesForDate(selectedDate, workingHours, intervalMinutes)
      .filter((time) => selectedDate !== minDate || parseMinutes(time) > parseMinutes(todayTime))
      .map((time) => ({ value: time, label: time }))
  }, [selectedDate, workingHours, intervalMinutes, minDate, todayTime])

  return (
    <div className="mt-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs leading-relaxed text-muted-foreground">Прокрутите колёса или выберите значение. Время показано по часовому поясу ресторана.</p>
        <span className="rounded-full bg-secondary px-3 py-1 text-xs text-secondary-foreground">Шаг {intervalMinutes} минут</span>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <WheelColumn id="preorder-date" label="Дата получения" options={dateOptions} value={selectedDate} onChange={onDateChange} />
        <WheelColumn id="preorder-time" label="Время получения" options={timeOptions} value={selectedTime} onChange={onTimeChange} />
      </div>
      <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
        Доступны только рабочие дни и свободные слоты. Максимальный период предзаказа — 30 дней.
      </p>
    </div>
  )
}
