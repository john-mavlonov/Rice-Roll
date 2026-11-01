// Типы публичных настроек и графика работы
import type { PublicWorkingHours, PublicStoreSettings } from "@/lib/storefront"

// Один интервал работы: время открытия и закрытия в формате "ЧЧ:ММ"
type Interval = { open: string; close: string }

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
    // Проверяем формат ЧЧ:ММ
    if (!/^\d{2}:\d{2}$/.test(candidate.open) || !/^\d{2}:\d{2}$/.test(candidate.close)) return []
    // Возвращаем корректный интервал
    return [{ open: candidate.open, close: candidate.close }]
  })
}

// Определяет день недели и минуты от начала суток в нужном часовом поясе
function timeParts(date: Date, timeZone: string) {
  // Разбираем дату на части с учётом часового пояса
  const parts = new Intl.DateTimeFormat("en-US", {
    // Часовой пояс магазина
    timeZone,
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
