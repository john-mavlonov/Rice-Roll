// Получение ключа Яндекс Геокодера из настроек
import { getYandexGeocoderApiKey } from "@/lib/integrations"
// Запись событий в журнал
import { logAppEvent } from "@/lib/app-logger"

// Подсказка адреса для автодополнения
export type AddressSuggestion = { label: string }
// Какой сервис Яндекса вызывается: подсказки или геокодер
export type YandexService = "geosuggest" | "geocoder"

// Собственный тип ошибки для проблем с API Яндекса
export class YandexApiError extends Error {
  // Конструктор сохраняет подробности ошибки
  constructor(
    // Какой сервис не ответил
    readonly service: YandexService,
    // HTTP-статус, если он был
    readonly statusCode: number | null,
    // Тип проблемы
    readonly code: "access_denied" | "http_error" | "timeout" | "network_error",
  ) {
    // Сообщение ошибки (без ключа API)
    super(`Yandex ${service} request failed`)
    // Имя ошибки для журнала
    this.name = "YandexApiError"
  }
}

// Форма ответа сервиса подсказок
type YandexSuggestResponse = {
  // Список найденных вариантов
  results?: Array<{
    // Основной текст варианта
    title?: { text?: string }
    // Дополнительный текст (город, район)
    subtitle?: { text?: string }
  }>
}

// Найденный объект геокодера
type YandexFeature = {
  // Геообъект
  GeoObject?: {
    // Координаты в виде строки "долгота широта"
    Point?: { pos?: string }
    // Метаданные объекта
    metaDataProperty?: {
      // Полный текст адреса
      GeocoderMetaData?: { text?: string }
    }
  }
}

// Форма ответа геокодера
type YandexGeocoderResponse = {
  // Тело ответа
  response?: {
    // Коллекция найденных объектов
    GeoObjectCollection?: {
      // Список объектов
      featureMember?: YandexFeature[]
    }
  }
}

// Определяет маршрут приложения для записи в журнал
function routeForService(service: YandexService) {
  // Подсказки вызываются из /api/address-suggestions, геокодер — из расчёта доставки
  return service === "geosuggest" ? "/api/address-suggestions" : "/api/delivery/estimate"
}

// Выполняет запрос к Яндексу с таймаутом и журналированием ошибок
async function requestYandex(url: string, service: YandexService, timeoutMs: number) {
  // Запоминаем время старта для подсчёта длительности
  const startedAt = Date.now()
  // Перехватываем сетевые ошибки
  try {
    // Делаем запрос без кэша и с ограничением времени
    const response = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(timeoutMs) })
    // Если Яндекс вернул ошибку HTTP
    if (!response.ok) {
      // 403 означает неверный ключ или нет доступа
      const code = response.status === 403 ? "access_denied" : "http_error"
      // Записываем событие в журнал
      await logAppEvent({
        // 403 — предупреждение, остальное — ошибка
        level: response.status === 403 ? "WARN" : "ERROR",
        // Категория журнала
        category: "geo",
        // Имя события
        event: `yandex.${service}.http_error`,
        // Сообщение
        message: `Yandex ${service} rejected the request.`,
        // Маршрут
        route: routeForService(service),
        // HTTP-статус
        statusCode: response.status,
        // Сколько длился запрос
        durationMs: Date.now() - startedAt,
        // Дополнительные данные (без ключа API)
        metadata: { provider: "yandex", reason: code },
      })
      // Выбрасываем типизированную ошибку
      throw new YandexApiError(service, response.status, code)
    }
    // Успешный ответ
    return response
  } catch (error) {
    // Уже обработанную ошибку Яндекса пробрасываем дальше
    if (error instanceof YandexApiError) throw error
    // Различаем таймаут и другие сетевые ошибки
    const code = error instanceof Error && error.name === "TimeoutError" ? "timeout" : "network_error"
    // Записываем в журнал
    await logAppEvent({
      // Уровень — ошибка
      level: "ERROR",
      // Категория
      category: "geo",
      // Имя события
      event: `yandex.${service}.network_error`,
      // Сообщение
      message: `Yandex ${service} could not be reached.`,
      // Маршрут
      route: routeForService(service),
      // Длительность до сбоя
      durationMs: Date.now() - startedAt,
      // Причина и тип ошибки
      metadata: { provider: "yandex", reason: code, errorType: error instanceof Error ? error.name : "UnknownError" },
    })
    // Выбрасываем типизированную ошибку
    throw new YandexApiError(service, null, code)
  }
}

// Выполняет операцию и возвращает результат или описание ошибки (без исключений)
async function capture<T>(operation: () => Promise<T>) {
  // Пробуем выполнить операцию
  try {
    // Успех: значение и код 200
    return { ok: true, value: await operation(), statusCode: 200, errorCode: null as string | null }
  } catch (error) {
    // Ошибка: возвращаем описание
    return {
      // Признак неудачи
      ok: false,
      // Значения нет
      value: null as T | null,
      // Статус из ошибки Яндекса, если он есть
      statusCode: error instanceof YandexApiError ? error.statusCode : null,
      // Код ошибки
      errorCode: error instanceof YandexApiError ? error.code : "unknown_error",
    }
  }
}

// Проверяет, задан ли ключ Яндекс Геокодера
export async function hasGeocoderKey() {
  // Преобразуем наличие ключа в true/false
  return Boolean(await getYandexGeocoderApiKey())
}

// Ищет варианты адреса для автодополнения
export async function searchAddresses(query: string, apiKey?: string | null): Promise<AddressSuggestion[]> {
  // Берём переданный ключ или ключ из настроек
  const key = apiKey?.trim() || await getYandexGeocoderApiKey()
  // Без ключа подсказок нет
  if (!key) return []

  // Формируем параметры запроса
  const parameters = new URLSearchParams({ apikey: key, text: query, lang: "ru_RU", results: "5" })
  // Запрашиваем сервис подсказок (таймаут 5 секунд)
  const response = await requestYandex(`https://suggest-maps.yandex.ru/v1/suggest?${parameters}`, "geosuggest", 5000)
  // Разбираем JSON
  const data = await response.json() as YandexSuggestResponse
  // Превращаем результаты в строки адресов
  const labels = (data.results ?? []).flatMap((result) => {
    // Основной текст
    const title = result.title?.text?.trim()
    // Дополнительный текст
    const subtitle = result.subtitle?.text?.trim()
    // Склеиваем через запятую
    const label = [title, subtitle].filter(Boolean).join(", ")
    // Пустые варианты отбрасываем
    return label ? [label] : []
  })
  // Убираем дубликаты и оборачиваем в объекты
  return [...new Set(labels)].map((label) => ({ label }))
}

// Преобразует адрес в координаты
export async function geocodeAddress(address: string, apiKey?: string | null) {
  // Берём переданный ключ или ключ из настроек
  const key = apiKey?.trim() || await getYandexGeocoderApiKey()
  // Без ключа координат нет
  if (!key) return null

  // Параметры запроса геокодера
  const parameters = new URLSearchParams({
    // Ключ API
    apikey: key,
    // Искомый адрес
    geocode: address,
    // Формат ответа
    format: "json",
    // Язык
    lang: "ru_RU",
    // Нужен один лучший результат
    results: "1",
  })
  // Запрашиваем геокодер (таймаут 6 секунд)
  const response = await requestYandex(`https://geocode-maps.yandex.ru/1.x/?${parameters}`, "geocoder", 6000)
  // Разбираем JSON
  const data = await response.json() as YandexGeocoderResponse
  // Берём первый найденный объект
  const feature = data.response?.GeoObjectCollection?.featureMember?.[0]?.GeoObject
  // Координаты приходят строкой "долгота широта"
  const point = feature?.Point?.pos?.split(" ").map(Number)
  // Долгота
  const longitude = point?.[0]
  // Широта
  const latitude = point?.[1]
  // Если координаты некорректны — возвращаем null
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return null
  // Возвращаем координаты
  return { latitude: latitude as number, longitude: longitude as number }
}

// Проверяет работу ключа Яндекса (кнопка «Проверить» в админке)
export async function testYandexConnection() {
  // Берём ключ
  const key = await getYandexGeocoderApiKey()
  // Если ключа нет — возвращаем «не настроено»
  if (!key) {
    // Структура ответа для отсутствующего ключа
    return {
      // Не настроено
      configured: false,
      // Подсказки недоступны
      geosuggest: { ok: false, statusCode: null, resultCount: 0, errorCode: "missing_key" },
      // Геокодер недоступен
      geocoder: { ok: false, statusCode: null, coordinatesFound: false, errorCode: "missing_key" },
    }
  }

  // Параллельно проверяем оба сервиса на запросе «Москва»
  const [suggestTest, geocoderTest] = await Promise.all([
    // Проверка подсказок
    capture(() => searchAddresses("Москва", key)),
    // Проверка геокодера
    capture(() => geocodeAddress("Москва", key)),
  ])
  // Нашлись ли координаты
  const coordinatesFound = Boolean(geocoderTest.value)
  // Итоговый результат проверки
  return {
    // Ключ задан
    configured: true,
    // Результат проверки подсказок
    geosuggest: {
      // Успешно ли
      ok: suggestTest.ok,
      // HTTP-статус
      statusCode: suggestTest.statusCode,
      // Сколько вариантов вернулось
      resultCount: suggestTest.value?.length ?? 0,
      // Код ошибки
      errorCode: suggestTest.errorCode,
    },
    // Результат проверки геокодера
    geocoder: {
      // Успешно, только если запрос прошёл и координаты найдены
      ok: geocoderTest.ok && coordinatesFound,
      // HTTP-статус
      statusCode: geocoderTest.statusCode,
      // Найдены ли координаты
      coordinatesFound,
      // Если запрос успешен, но координат нет — отдельный код
      errorCode: geocoderTest.ok && !coordinatesFound ? "no_coordinates" : geocoderTest.errorCode,
    },
  }
}

// Расстояние по прямой между двумя точками (формула гаверсинуса), в километрах
export function distanceInKm(
  // Точка отправления (ресторан)
  origin: { latitude: number; longitude: number },
  // Точка назначения (клиент)
  destination: { latitude: number; longitude: number },
) {
  // Средний радиус Земли в километрах
  const earthRadiusKm = 6371.0088
  // Перевод градусов в радианы
  const radians = (degrees: number) => (degrees * Math.PI) / 180
  // Разница широт
  const latitudeDelta = radians(destination.latitude - origin.latitude)
  // Разница долгот
  const longitudeDelta = radians(destination.longitude - origin.longitude)
  // Широта первой точки
  const firstLatitude = radians(origin.latitude)
  // Широта второй точки
  const secondLatitude = radians(destination.latitude)
  // Промежуточное значение формулы гаверсинуса
  const haversine = Math.sin(latitudeDelta / 2) ** 2
    + Math.cos(firstLatitude) * Math.cos(secondLatitude) * Math.sin(longitudeDelta / 2) ** 2
  // Итоговое расстояние
  return earthRadiusKm * 2 * Math.atan2(Math.sqrt(haversine), Math.sqrt(1 - haversine))
}
