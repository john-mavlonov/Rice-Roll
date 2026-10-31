import type { PublicWorkingHours, PublicStoreSettings } from "@/lib/storefront"

type Interval = { open: string; close: string }

function parseIntervals(value: unknown): Interval[] {
  if (!Array.isArray(value)) return []
  return value.flatMap((item) => {
    if (!item || typeof item !== "object") return []
    const candidate = item as Record<string, unknown>
    if (typeof candidate.open !== "string" || typeof candidate.close !== "string") return []
    if (!/^\d{2}:\d{2}$/.test(candidate.open) || !/^\d{2}:\d{2}$/.test(candidate.close)) return []
    return [{ open: candidate.open, close: candidate.close }]
  })
}

function timeParts(date: Date, timeZone: string) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date)
  const value = Object.fromEntries(parts.map((part) => [part.type, part.value]))
  const weekdayMap: Record<string, number> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 }
  return {
    weekday: weekdayMap[value.weekday] ?? 0,
    minutes: Number(value.hour) * 60 + Number(value.minute),
  }
}

function minutes(value: string) {
  const [hours, mins] = value.split(":").map(Number)
  return hours * 60 + mins
}

function openingLabel(date: Date, time: string, timeZone: string, offsetDays: number) {
  const day = offsetDays === 0
    ? "сегодня"
    : offsetDays === 1
      ? "завтра"
      : new Intl.DateTimeFormat("ru-RU", { weekday: "long", timeZone }).format(date)
  return `${day} в ${time}`
}

export type RestaurantStatus = { isOpen: boolean; label: string; nextOpening: string | null }

export function getTodayHoursLabel(
  settings: Pick<PublicStoreSettings, "timeZone">,
  schedule: PublicWorkingHours[],
  now = new Date(),
) {
  let current
  try {
    current = timeParts(now, settings.timeZone)
  } catch {
    current = timeParts(now, "UTC")
  }

  const today = schedule.find((day) => day.weekday === current.weekday)
  if (!today) return "График не настроен"
  if (today.isClosed) return "Сегодня выходной"

  const intervals = parseIntervals(today.intervals)
  return intervals.length
    ? `Сегодня: ${intervals.map((interval) => `${interval.open}–${interval.close}`).join(", ")}`
    : "График не настроен"
}

export function getRestaurantStatus(
  settings: Pick<PublicStoreSettings, "acceptingOrders" | "timeZone">,
  schedule: PublicWorkingHours[],
  now = new Date(),
): RestaurantStatus {
  if (!settings.acceptingOrders) {
    return { isOpen: false, label: "Приём заказов приостановлен", nextOpening: null as string | null }
  }

  let current
  try {
    current = timeParts(now, settings.timeZone)
  } catch {
    current = timeParts(now, "UTC")
  }

  const today = schedule.find((day) => day.weekday === current.weekday)
  const todaysIntervals = today && !today.isClosed ? parseIntervals(today.intervals) : []
  const activeInterval = todaysIntervals.find((interval) => {
    const start = minutes(interval.open)
    const end = minutes(interval.close)
    return start <= end ? current.minutes >= start && current.minutes < end : current.minutes >= start || current.minutes < end
  })

  if (activeInterval) {
    return { isOpen: true, label: "Принимаем заказы", nextOpening: null as string | null }
  }

  let nextOpening: string | null = null
  for (let offset = 0; offset < 8 && !nextOpening; offset += 1) {
    const candidateDate = new Date(now.getTime() + offset * 24 * 60 * 60 * 1000)
    const candidate = timeParts(candidateDate, settings.timeZone)
    const day = schedule.find((entry) => entry.weekday === candidate.weekday)
    if (!day || day.isClosed) continue

    const interval = parseIntervals(day.intervals).find((entry) => offset > 0 || minutes(entry.open) > current.minutes)
    if (interval) nextOpening = openingLabel(candidateDate, interval.open, settings.timeZone, offset)
  }

  return {
    isOpen: false,
    label: nextOpening ? `Откроемся ${nextOpening}` : "Сегодня заказы не принимаем",
    nextOpening,
  }
}
