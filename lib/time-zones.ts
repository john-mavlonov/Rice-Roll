// Русские названия популярных часовых поясов
const russianCityNames: Record<string, string> = {
  // Всемирное координированное время
  UTC: "Всемирное время",
  // Европа
  "Europe/London": "Лондон",
  "Europe/Paris": "Париж",
  // Россия: европейская часть
  "Europe/Moscow": "Москва",
  "Europe/Kaliningrad": "Калининград",
  "Europe/Samara": "Самара",
  "Europe/Volgograd": "Волгоград",
  // Россия: Урал и Сибирь
  "Asia/Yekaterinburg": "Екатеринбург",
  "Asia/Omsk": "Омск",
  "Asia/Novosibirsk": "Новосибирск",
  "Asia/Barnaul": "Барнаул",
  "Asia/Krasnoyarsk": "Красноярск",
  "Asia/Irkutsk": "Иркутск",
  "Asia/Chita": "Чита",
  // Россия: Дальний Восток
  "Asia/Vladivostok": "Владивосток",
  "Asia/Magadan": "Магадан",
  "Asia/Sakhalin": "Сахалин",
  "Asia/Kamchatka": "Камчатка",
  "Asia/Anadyr": "Анадырь",
  // Азия
  "Asia/Almaty": "Алматы",
  "Asia/Tashkent": "Ташкент",
  "Asia/Tokyo": "Токио",
  "Asia/Seoul": "Сеул",
  "Asia/Shanghai": "Шанхай",
  "Asia/Dubai": "Дубай",
  // Америка
  "America/New_York": "Нью-Йорк",
  "America/Chicago": "Чикаго",
  "America/Los_Angeles": "Лос-Анджелес",
  "America/Toronto": "Торонто",
  "America/Sao_Paulo": "Сан-Паулу",
  // Океания
  "Australia/Sydney": "Сидней",
  "Pacific/Auckland": "Окленд",
}

// Запасной список поясов для старых сред, где нет Intl.supportedValuesOf
const fallbackTimeZones = [
  "UTC",
  "Europe/London",
  "Europe/Paris",
  "Europe/Moscow",
  "Asia/Yekaterinburg",
  "Asia/Omsk",
  "Asia/Novosibirsk",
  "Asia/Krasnoyarsk",
  "Asia/Irkutsk",
  "Asia/Vladivostok",
  "America/New_York",
  "America/Chicago",
  "America/Los_Angeles",
  "Asia/Tokyo",
  "Australia/Sydney",
]

// Вычисляет смещение пояса относительно UTC
function getOffset(timeZone: string, date: Date) {
  // Просим у Intl название пояса в виде "GMT+03:00"
  const parts = new Intl.DateTimeFormat("en-US", {
    // Нужный часовой пояс
    timeZone,
    // Длинный формат смещения
    timeZoneName: "longOffset",
  }).formatToParts(date)
  // Достаём строку смещения
  const rawOffset = parts.find((part) => part.type === "timeZoneName")?.value ?? "GMT"
  // Разбираем знак, часы и минуты
  const match = rawOffset.match(/^GMT(?:([+-])(\d{1,2})(?::(\d{2}))?)?$/)
  // Знак смещения
  const sign = match?.[1] === "-" ? -1 : 1
  // Смещение в минутах
  const offsetMinutes = match?.[2]
    ? sign * (Number(match[2]) * 60 + Number(match[3] ?? 0))
    : 0

  // Возвращаем подпись и минуты
  return {
    // "GMT" заменяем на "UTC" для читаемости
    label: rawOffset.replace(/^GMT/, "UTC"),
    // Смещение в минутах (для сортировки)
    minutes: offsetMinutes,
  }
}

// Возвращает название города для пояса
function cityName(timeZone: string) {
  // Если есть русское название — используем его
  if (russianCityNames[timeZone]) return russianCityNames[timeZone]
  // Иначе берём последнюю часть идентификатора и убираем подчёркивания
  return (timeZone.split("/").at(-1) ?? timeZone).replace(/_/g, " ")
}

// Список часовых поясов для выпадающего списка в админке
export function getTimeZoneOptions(currentTimeZone: string) {
  // Берём все поддерживаемые пояса или запасной список
  const supported = typeof Intl.supportedValuesOf === "function"
    ? Intl.supportedValuesOf("timeZone")
    : fallbackTimeZones
  // Убираем дубликаты через Set и всегда включаем UTC
  const timeZones = new Set(["UTC", ...supported])

  // Проверяем, что текущий пояс магазина корректен
  try {
    // Если пояс неверный, конструктор выбросит ошибку
    new Intl.DateTimeFormat("en-US", { timeZone: currentTimeZone })
    // Гарантируем, что текущий пояс есть в списке
    timeZones.add(currentTimeZone)
  } catch {
    // Иначе используем Москву
    timeZones.add("Europe/Moscow")
  }

  // Текущее время нужно для актуального смещения (с учётом летнего времени)
  const now = new Date()
  // Формируем список вариантов
  return [...timeZones]
    .flatMap((timeZone) => {
      // Пропускаем пояса, для которых не удалось вычислить смещение
      try {
        // Смещение пояса
        const offset = getOffset(timeZone, now)
        // Элемент списка
        return [{
          // Значение, которое сохраняется в настройках
          value: timeZone,
          // Название города
          city: cityName(timeZone),
          // Смещение для сортировки
          offsetMinutes: offset.minutes,
          // Подпись в списке
          label: `${offset.label} · ${cityName(timeZone)} (${timeZone})`,
        }]
      } catch {
        // Пояс не поддерживается — пропускаем
        return []
      }
    })
    // Сортируем по смещению, затем по названию города
    .sort((left, right) => left.offsetMinutes - right.offsetMinutes || left.city.localeCompare(right.city, "ru"))
    // Оставляем только значение и подпись
    .map(({ value, label }) => ({ value, label }))
}
