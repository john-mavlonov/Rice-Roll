const russianCityNames: Record<string, string> = {
  UTC: "Всемирное время",
  "Europe/London": "Лондон",
  "Europe/Paris": "Париж",
  "Europe/Moscow": "Москва",
  "Europe/Kaliningrad": "Калининград",
  "Europe/Samara": "Самара",
  "Europe/Volgograd": "Волгоград",
  "Asia/Yekaterinburg": "Екатеринбург",
  "Asia/Omsk": "Омск",
  "Asia/Novosibirsk": "Новосибирск",
  "Asia/Barnaul": "Барнаул",
  "Asia/Krasnoyarsk": "Красноярск",
  "Asia/Irkutsk": "Иркутск",
  "Asia/Chita": "Чита",
  "Asia/Vladivostok": "Владивосток",
  "Asia/Magadan": "Магадан",
  "Asia/Sakhalin": "Сахалин",
  "Asia/Kamchatka": "Камчатка",
  "Asia/Anadyr": "Анадырь",
  "Asia/Almaty": "Алматы",
  "Asia/Tashkent": "Ташкент",
  "Asia/Tokyo": "Токио",
  "Asia/Seoul": "Сеул",
  "Asia/Shanghai": "Шанхай",
  "Asia/Dubai": "Дубай",
  "America/New_York": "Нью-Йорк",
  "America/Chicago": "Чикаго",
  "America/Los_Angeles": "Лос-Анджелес",
  "America/Toronto": "Торонто",
  "America/Sao_Paulo": "Сан-Паулу",
  "Australia/Sydney": "Сидней",
  "Pacific/Auckland": "Окленд",
}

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

function getOffset(timeZone: string, date: Date) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    timeZoneName: "longOffset",
  }).formatToParts(date)
  const rawOffset = parts.find((part) => part.type === "timeZoneName")?.value ?? "GMT"
  const match = rawOffset.match(/^GMT(?:([+-])(\d{1,2})(?::(\d{2}))?)?$/)
  const sign = match?.[1] === "-" ? -1 : 1
  const offsetMinutes = match?.[2]
    ? sign * (Number(match[2]) * 60 + Number(match[3] ?? 0))
    : 0

  return {
    label: rawOffset.replace(/^GMT/, "UTC"),
    minutes: offsetMinutes,
  }
}

function cityName(timeZone: string) {
  if (russianCityNames[timeZone]) return russianCityNames[timeZone]
  return (timeZone.split("/").at(-1) ?? timeZone).replace(/_/g, " ")
}

export function getTimeZoneOptions(currentTimeZone: string) {
  const supported = typeof Intl.supportedValuesOf === "function"
    ? Intl.supportedValuesOf("timeZone")
    : fallbackTimeZones
  const timeZones = new Set(["UTC", ...supported])

  try {
    new Intl.DateTimeFormat("en-US", { timeZone: currentTimeZone })
    timeZones.add(currentTimeZone)
  } catch {
    timeZones.add("Europe/Moscow")
  }

  const now = new Date()
  return [...timeZones]
    .flatMap((timeZone) => {
      try {
        const offset = getOffset(timeZone, now)
        return [{
          value: timeZone,
          city: cityName(timeZone),
          offsetMinutes: offset.minutes,
          label: `${offset.label} · ${cityName(timeZone)} (${timeZone})`,
        }]
      } catch {
        return []
      }
    })
    .sort((left, right) => left.offsetMinutes - right.offsetMinutes || left.city.localeCompare(right.city, "ru"))
    .map(({ value, label }) => ({ value, label }))
}
