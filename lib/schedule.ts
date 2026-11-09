// Типы публичных настроек и графика работы
import type { PublicWorkingHours, PublicStoreSettings } from "@/lib/storefront"

// Один интервал работы: время открытия и закрытия в формате "ЧЧ:ММ"
type Interval = { open: string; close: string }

const timePartsFormatterCache = new Map<string, Intl.DateTimeFormat>()
const localDateFormatterCache = new Map<string, Intl.DateTimeFormat>()
const localTimeFormatterCache = new Map<string, Intl.DateTimeFormat>()
const zonedClockFormatterCache = new Map<string, Intl.DateTimeFormat>()

function getCachedFormatter(
  cache: Map<string, Intl.DateTimeFormat>,
  timeZone: string,
  locale: string,
  options: Intl.DateTimeFormatOptions,
) {
  const cached = cache.get(timeZone)
  if (cached) return cached
  const formatter = new Intl.DateTimeFormat(locale, { ...options, timeZone })
  cache.set(timeZone, formatter)
  return formatter
}

// Безопасно разбирает интервалы из JSON, отбрасывая некорректные
function parseIntervals(value: unknown): Interval[] {
  // Если это не массив — интервалов нет
  if (!Array.isArray(value)) return []
  // Обходим элементы и оставляем только корректные
  return value.flatMap((item) => {
    // Элемент должен быть объектом
    if (!item || typeof item !== "object") return []
    // Приводим к словарю
    const candidate = item as Record<string, unknown>
    // Время открытия и закрытия должно быть строкой
    if (typeof candidate.open !== "string" || typeof candidate.close !== "string") return []
    // Проверяем существующее время в 24-часовом формате
    const timePattern = /^(?:[01]\d|2[0-3]):[0-5]\d$/
    if (!timePattern.test(candidate.open) || !timePattern.test(candidate.close)) return []
    // Возвращаем корректный интервал
    return [{ open: candidate.open, close: candidate.close }]
  })
}

// Определяет день недели и минуты от начала суток в нужном часовом поясе
function timeParts(date: Date, timeZone: string) {
  // Разбираем дату на части с учётом часового пояса
  const parts = getCachedFormatter(timePartsFormatterCache, timeZone, "en-US", {
    // Короткое название дня недели
    weekday: "short",
    // Часы в две цифры
    hour: "2-digit",
    // Минуты в две цифры
    minute: "2-digit",
    // 24-часовой формат
    hourCycle: "h23",
  }).formatToParts(date)
  // Превращаем части в словарь «тип -> значение»
  const value = Object.fromEntries(parts.map((part) => [part.type, part.value]))
  // Соответствие дня недели его номеру (воскресенье = 0)
  const weekdayMap: Record<string, number> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 }
  // Возвращаем номер дня и минуты с начала суток
  return {
    // Номер дня недели
    weekday: weekdayMap[value.weekday] ?? 0,
    // Минуты с начала суток
    minutes: Number(value.hour) * 60 + Number(value.minute),
  }
}

// Переводит "ЧЧ:ММ" в минуты от начала суток
function minutes(value: string) {
  // Делим строку на часы и минуты
  const [hours, mins] = value.split(":").map(Number)
  // Считаем минуты
  return hours * 60 + mins
}

// Формирует допустимые слоты выбранной даты с шагом 10, 15 или 30 минут.
export function getPreorderTimesForDate(date: string, schedule: PublicWorkingHours[], intervalMinutes = 15) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return []
  const selectedDate = new Date(`${date}T00:00:00.000Z`)
  if (!Number.isFinite(selectedDate.getTime()) || selectedDate.toISOString().slice(0, 10) !== date) return []

  const day = schedule.find((entry) => entry.weekday === selectedDate.getUTCDay())
  if (!day || day.isClosed) return []
  const step = [10, 15, 30].includes(intervalMinutes) ? intervalMinutes : 15
  const slots = new Set<string>()

  for (const interval of parseIntervals(day.intervals)) {
    const start = minutes(interval.open)
    const end = minutes(interval.close)
    const duration = start < end ? end - start : start > end ? 1440 - start + end : 0
    for (let offset = 0; offset < duration; offset += step) {
      const time = (start + offset) % 1440
      slots.add(`${String(Math.floor(time / 60)).padStart(2, "0")}:${String(time % 60).padStart(2, "0")}`)
    }
  }

  return [...slots].sort((first, second) => minutes(first) - minutes(second))
}

// Формирует подпись вида «сегодня в 12:00» или «в пятницу в 12:00»
function openingLabel(date: Date, time: string, timeZone: string, offsetDays: number) {
  // Выбираем слово для дня
  const day = offsetDays === 0
    // Сегодня
    ? "сегодня"
    : offsetDays === 1
      // Завтра
      ? "завтра"
      // Иначе название дня недели по-русски
      : new Intl.DateTimeFormat("ru-RU", { weekday: "long", timeZone }).format(date)
  // Собираем итоговую подпись
  return `${day} в ${time}`
}

// Тип статуса ресторана
export type RestaurantStatus = { isOpen: boolean; label: string; nextOpening: string | null }

// Возвращает подпись часов работы на сегодня
export function getTodayHoursLabel(
  // Нужен только часовой пояс
  settings: Pick<PublicStoreSettings, "timeZone">,
  // График на неделю
  schedule: PublicWorkingHours[],
  // Текущее время (можно подменить в тестах)
  now = new Date(),
) {
  // Текущие день и время
  let current
  // Если часовой пояс некорректен, переходим на UTC
  try {
    // Вычисляем в поясе магазина
    current = timeParts(now, settings.timeZone)
  } catch {
    // Запасной вариант
    current = timeParts(now, "UTC")
  }

  // Находим запись на сегодня
  const today = schedule.find((day) => day.weekday === current.weekday)
  // Нет записи — график не настроен
  if (!today) return "График не настроен"
  // Выходной день
  if (today.isClosed) return "Сегодня выходной"

  // Разбираем интервалы
  const intervals = parseIntervals(today.intervals)
  // Если интервалы есть — показываем их через запятую
  return intervals.length
    ? `Сегодня: ${intervals.map((interval) => `${interval.open}–${interval.close}`).join(", ")}`
    : "График не настроен"
}

// Определяет, открыт ли ресторан сейчас, и когда откроется
export function getRestaurantStatus(
  // Нужны флаг приёма заказов и часовой пояс
  settings: Pick<PublicStoreSettings, "acceptingOrders" | "timeZone">,
  // График на неделю
  schedule: PublicWorkingHours[],
  // Текущее время
  now = new Date(),
): RestaurantStatus {
  // Если владелец приостановил приём заказов — закрыто независимо от графика
  if (!settings.acceptingOrders) {
    // Возвращаем статус «приостановлено»
    return { isOpen: false, label: "Приём заказов приостановлен", nextOpening: null as string | null }
  }

  // Текущие день и время
  let current
  // С защитой от неверного часового пояса
  try {
    // В поясе магазина
    current = timeParts(now, settings.timeZone)
  } catch {
    // Запасной вариант — UTC
    current = timeParts(now, "UTC")
  }

  // Расписание на сегодня
  const today = schedule.find((day) => day.weekday === current.weekday)
  // Интервалы работы сегодня (если день не выходной)
  const todaysIntervals = today && !today.isClosed ? parseIntervals(today.intervals) : []
  // Ищем интервал, в который попадает текущее время
  const activeInterval = todaysIntervals.find((interval) => {
    // Начало интервала в минутах
    const start = minutes(interval.open)
    // Конец интервала в минутах
    const end = minutes(interval.close)
    // Обычный интервал или переходящий через полночь
    return start <= end ? current.minutes >= start && current.minutes < end : current.minutes >= start || current.minutes < end
  })

  // Если сейчас идёт рабочий интервал — открыто
  if (activeInterval) {
    // Возвращаем статус «принимаем заказы»
    return { isOpen: true, label: "Принимаем заказы", nextOpening: null as string | null }
  }

  // Ищем ближайшее открытие в ближайшие 8 суток
  let nextOpening: string | null = null
  // Перебираем дни со смещением
  for (let offset = 0; offset < 8 && !nextOpening; offset += 1) {
    // Дата-кандидат
    const candidateDate = new Date(now.getTime() + offset * 24 * 60 * 60 * 1000)
    // День недели кандидата
    const candidate = timeParts(candidateDate, settings.timeZone)
    // Расписание на этот день
    const day = schedule.find((entry) => entry.weekday === candidate.weekday)
    // Пропускаем отсутствующие и выходные дни
    if (!day || day.isClosed) continue

    // Для сегодня берём только будущие интервалы, для других дней — любой
    const interval = parseIntervals(day.intervals).find((entry) => offset > 0 || minutes(entry.open) > current.minutes)
    // Если нашли — формируем подпись
    if (interval) nextOpening = openingLabel(candidateDate, interval.open, settings.timeZone, offset)
  }

  // Возвращаем статус «закрыто» с подсказкой
  return {
    // Закрыто
    isOpen: false,
    // Подпись о следующем открытии
    label: nextOpening ? `Откроемся ${nextOpening}` : "Сегодня заказы не принимаем",
    // Текст следующего открытия
    nextOpening,
  }
}

// Варианты минимального срока предзаказа, доступные владельцу в админке
export const PREORDER_LEAD_TIME_OPTIONS = [0, 15, 30, 45, 60, 90, 120, 180, 240, 360] as const

// Предзаказ можно оформить не дальше чем на месяц вперёд
export const PREORDER_MAX_DAYS_AHEAD = 30

// Возвращает дату YYYY-MM-DD в часовом поясе магазина
export function getLocalDateString(value: Date, timeZone: string) {
  const format = (zone: string) => {
    const parts = getCachedFormatter(localDateFormatterCache, zone, "en-CA", { year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(value)
    const fields = Object.fromEntries(parts.map((part) => [part.type, part.value]))
    return `${fields.year}-${fields.month}-${fields.day}`
  }

  try {
    return format(timeZone)
  } catch {
    return format("UTC")
  }
}

// Время ресторана в формате HH:mm для начального состояния выбора слота.
export function getLocalTimeString(value: Date, timeZone: string) {
  const format = (zone: string) => getCachedFormatter(localTimeFormatterCache, zone, "en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(value)

  try {
    return format(timeZone)
  } catch {
    return format("UTC")
  }
}

// Нижняя и верхняя даты, допустимые в форме предзаказа
export function getPreorderDateBounds(now: Date, timeZone: string) {
  const minDate = getLocalDateString(now, timeZone)
  const maxDateValue = new Date(`${minDate}T00:00:00.000Z`)
  maxDateValue.setUTCDate(maxDateValue.getUTCDate() + PREORDER_MAX_DAYS_AHEAD)
  return { minDate, maxDate: maxDateValue.toISOString().slice(0, 10) }
}

// Представляет момент времени как компоненты местных часов в заданной зоне
function zonedClockParts(value: Date, timeZone: string) {
  const parts = getCachedFormatter(zonedClockFormatterCache, timeZone, "en-US", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(value)
  const fields = Object.fromEntries(parts.map((part) => [part.type, part.value]))
  return { year: Number(fields.year), month: Number(fields.month), day: Number(fields.day), hour: Number(fields.hour), minute: Number(fields.minute) }
}

// Преобразует выбранные местные дату и время в абсолютный момент с учётом летнего времени
function localDateTimeToInstant(date: string, time: string, timeZone: string) {
  const [year, month, day] = date.split("-").map(Number)
  const [hour, minute] = time.split(":").map(Number)
  const targetClock = Date.UTC(year, month - 1, day, hour, minute)
  let timestamp = targetClock

  try {
    for (let attempt = 0; attempt < 4; attempt += 1) {
      const local = zonedClockParts(new Date(timestamp), timeZone)
      const representedClock = Date.UTC(local.year, local.month - 1, local.day, local.hour, local.minute)
      const correction = targetClock - representedClock
      if (correction === 0) break
      timestamp += correction
    }

    const verified = zonedClockParts(new Date(timestamp), timeZone)
    if (verified.year !== year || verified.month !== month || verified.day !== day || verified.hour !== hour || verified.minute !== minute) return null
    return new Date(timestamp)
  } catch {
    return null
  }
}

// Возвращает только слоты, до которых остаётся настроенный минимум времени.
export function getPreorderTimesAfterLeadTime(
  date: string,
  schedule: PublicWorkingHours[],
  intervalMinutes: number,
  timeZone: string,
  now: Date,
  minimumLeadTimeMinutes: number,
) {
  const { minDate, maxDate } = getPreorderDateBounds(now, timeZone)
  if (date < minDate || date > maxDate) return []

  const leadTime = Number.isInteger(minimumLeadTimeMinutes) ? Math.max(0, Math.min(360, minimumLeadTimeMinutes)) : 0
  const earliestAllowedTime = now.getTime() + leadTime * 60_000

  return getPreorderTimesForDate(date, schedule, intervalMinutes).filter((time) => {
    const scheduledFor = localDateTimeToInstant(date, time, timeZone)
    return scheduledFor !== null && scheduledFor > now && scheduledFor.getTime() >= earliestAllowedTime
  })
}

// Проверяет будущий слот по часовому поясу, рабочему дню, интервалам и минимальному сроку.
export function resolvePreorderDateTime(
  date: string,
  time: string,
  timeZone: string,
  schedule: PublicWorkingHours[],
  intervalMinutes = 15,
  minimumLeadTimeMinutes = 0,
  now = new Date(),
) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(time)) return null
  if (!getPreorderTimesAfterLeadTime(date, schedule, intervalMinutes, timeZone, now, minimumLeadTimeMinutes).includes(time)) return null
  return localDateTimeToInstant(date, time, timeZone)
}
