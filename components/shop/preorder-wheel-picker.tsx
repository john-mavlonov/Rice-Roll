"use client"

import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react"
import { CalendarDays, Check, Clock3 } from "lucide-react"
import type { PublicWorkingHours } from "@/lib/storefront"
import { getPreorderTimesForDate } from "@/lib/schedule"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"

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
      <div className="mb-2 flex min-h-6 items-center gap-2 text-muted-foreground">
        {id === "preorder-date" ? <CalendarDays aria-hidden="true" /> : <Clock3 aria-hidden="true" />}
        <h3 id={`${id}-label`} className="text-sm font-semibold text-foreground">{label}</h3>
      </div>
      {options.length ? (
        <div className="relative h-60 overflow-hidden rounded-2xl border border-primary/15 bg-background/70 shadow-inner shadow-primary/5">
          <div
            ref={containerRef}
            role="listbox"
            aria-label={label}
            aria-activedescendant={value ? `${id}-${value.replaceAll(":", "-")}` : undefined}
            tabIndex={0}
            onScroll={selectNearest}
            onKeyDown={selectByKeyboard}
            className="h-full snap-y snap-mandatory overflow-y-auto overscroll-contain py-24 text-center outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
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
                className={`flex h-12 cursor-pointer snap-center flex-col items-center justify-center px-2 text-center transition-[color,transform] duration-150 ${option.value === value ? "scale-[1.03] font-semibold text-foreground" : "text-muted-foreground hover:text-foreground"}`}
              >
                <span className="text-sm leading-5">{option.label}</span>
                {option.detail ? <span className="text-[11px] leading-4 text-muted-foreground">{option.detail}</span> : null}
              </div>
            ))}
          </div>
          <div aria-hidden="true" className="pointer-events-none absolute inset-x-2 top-1/2 h-12 -translate-y-1/2 rounded-xl border border-primary/20 bg-secondary/55 shadow-sm" />
          <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-16 bg-gradient-to-b from-background via-background/85 to-transparent" />
          <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-background via-background/85 to-transparent" />
        </div>
      ) : (
        <div className="flex h-60 items-center justify-center rounded-2xl border border-dashed border-border bg-background px-4 text-center text-sm leading-relaxed text-muted-foreground">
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
  autoOpen,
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
  autoOpen: boolean
  onDateChange: (date: string) => void
  onTimeChange: (time: string) => void
}) {
  const [open, setOpen] = useState(autoOpen)
  const [portalContainer, setPortalContainer] = useState<HTMLElement | null>(null)
  const [draftDate, setDraftDate] = useState(selectedDate)
  const [draftTime, setDraftTime] = useState(selectedTime)
  const dateOptions = useMemo(
    () => formatDateOptions(minDate, maxDate, workingHours, intervalMinutes, todayTime),
    [minDate, maxDate, workingHours, intervalMinutes, todayTime],
  )
  const timeOptions = useMemo(() => {
    if (!draftDate) return []
    return getPreorderTimesForDate(draftDate, workingHours, intervalMinutes)
      .filter((time) => draftDate !== minDate || parseMinutes(time) > parseMinutes(todayTime))
      .map((time) => ({ value: time, label: time }))
  }, [draftDate, workingHours, intervalMinutes, minDate, todayTime])
  const selectedDateOption = dateOptions.find((option) => option.value === selectedDate)
  const selectedLabel = selectedDate && selectedTime
    ? `${selectedDateOption?.label ?? selectedDateOption?.detail ?? selectedDate} · ${selectedTime}`
    : "Выбрать дату и время"

  useEffect(() => {
    setPortalContainer(document.getElementById("store-brand-root"))
  }, [])

  const handleOpenChange = (nextOpen: boolean) => {
    if (nextOpen) {
      setDraftDate(selectedDate)
      setDraftTime(selectedTime)
    }
    setOpen(nextOpen)
  }

  const handleDateChange = (date: string) => {
    const nextTimes = getPreorderTimesForDate(date, workingHours, intervalMinutes)
      .filter((time) => date !== minDate || parseMinutes(time) > parseMinutes(todayTime))
    setDraftDate(date)
    setDraftTime((current) => nextTimes.includes(current) ? current : nextTimes[0] ?? "")
  }

  const confirmSelection = () => {
    onDateChange(draftDate)
    onTimeChange(draftTime)
    setOpen(false)
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger render={<Button type="button" variant="outline" className="h-12 w-full justify-between rounded-2xl border-primary/20 bg-background px-4 text-left sm:w-auto sm:min-w-64" />}>
        <span className="flex min-w-0 items-center gap-3">
          <CalendarDays data-icon="inline-start" aria-hidden="true" />
          <span className="truncate">{selectedLabel}</span>
        </span>
        <span className="text-xs font-medium text-muted-foreground">Изменить</span>
      </DialogTrigger>
      <DialogContent
        portalContainer={portalContainer}
        className="grid max-h-[88dvh] w-[calc(100%-1rem)] grid-rows-[auto_minmax(0,1fr)_auto] gap-0 overflow-hidden rounded-[2rem] border border-primary/15 bg-card p-0 shadow-2xl sm:w-full sm:max-w-2xl max-sm:inset-x-2 max-sm:bottom-2 max-sm:top-auto max-sm:left-1/2 max-sm:translate-x-[-50%] max-sm:translate-y-0"
      >
        <DialogHeader className="border-b border-primary/15 bg-secondary/60 px-5 py-5 pr-14 text-secondary-foreground sm:px-7">
          <p className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-secondary-foreground/75">
            <CalendarDays aria-hidden="true" /> ВРЕМЯ ЗАКАЗА
          </p>
          <DialogTitle className="font-display text-2xl text-balance">Выберите дату и время</DialogTitle>
          <DialogDescription className="text-secondary-foreground/80">Прокрутите колесо, как в календаре iPhone. Доступны только свободные интервалы · шаг {intervalMinutes} минут.</DialogDescription>
        </DialogHeader>
        <div className="min-h-0 overflow-y-auto overscroll-contain px-4 py-4 sm:px-7 sm:py-6">
          <div className="grid grid-cols-2 gap-3 sm:gap-5">
            <WheelColumn id="preorder-date" label="Дата" options={dateOptions} value={draftDate} onChange={handleDateChange} />
            <WheelColumn id="preorder-time" label="Время" options={timeOptions} value={draftTime} onChange={setDraftTime} />
          </div>
          <p className="mt-4 text-center text-xs leading-relaxed text-muted-foreground">Время указано по часовому поясу ресторана. Предзаказ доступен на ближайшие 30 дней.</p>
        </div>
        <div className="flex flex-col gap-2 border-t border-border/70 bg-card/95 p-4 sm:flex-row sm:justify-end sm:px-7 sm:py-5">
          <Button type="button" variant="outline" className="rounded-full" onClick={() => setOpen(false)}>Отмена</Button>
          <Button type="button" className="rounded-full" disabled={!draftDate || !draftTime} onClick={confirmSelection}>
            <Check data-icon="inline-start" aria-hidden="true" />
            Подтвердить время
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
