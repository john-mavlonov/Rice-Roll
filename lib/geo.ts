import { getYandexGeocoderApiKey } from "@/lib/integrations"
import { logAppEvent } from "@/lib/app-logger"

export type AddressSuggestion = { label: string }
export type YandexService = "geosuggest" | "geocoder"

export class YandexApiError extends Error {
  constructor(
    readonly service: YandexService,
    readonly statusCode: number | null,
    readonly code: "access_denied" | "http_error" | "timeout" | "network_error",
  ) {
    super(`Yandex ${service} request failed`)
    this.name = "YandexApiError"
  }
}

type YandexSuggestResponse = {
  results?: Array<{
    title?: { text?: string }
    subtitle?: { text?: string }
  }>
}

type YandexFeature = {
  GeoObject?: {
    Point?: { pos?: string }
    metaDataProperty?: {
      GeocoderMetaData?: { text?: string }
    }
  }
}

type YandexGeocoderResponse = {
  response?: {
    GeoObjectCollection?: {
      featureMember?: YandexFeature[]
    }
  }
}

function routeForService(service: YandexService) {
  return service === "geosuggest" ? "/api/address-suggestions" : "/api/delivery/estimate"
}

async function requestYandex(url: string, service: YandexService, timeoutMs: number) {
  const startedAt = Date.now()
  try {
    const response = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(timeoutMs) })
    if (!response.ok) {
      const code = response.status === 403 ? "access_denied" : "http_error"
      await logAppEvent({
        level: response.status === 403 ? "WARN" : "ERROR",
        category: "geo",
        event: `yandex.${service}.http_error`,
        message: `Yandex ${service} rejected the request.`,
        route: routeForService(service),
        statusCode: response.status,
        durationMs: Date.now() - startedAt,
        metadata: { provider: "yandex", reason: code },
      })
      throw new YandexApiError(service, response.status, code)
    }
    return response
  } catch (error) {
    if (error instanceof YandexApiError) throw error
    const code = error instanceof Error && error.name === "TimeoutError" ? "timeout" : "network_error"
    await logAppEvent({
      level: "ERROR",
      category: "geo",
      event: `yandex.${service}.network_error`,
      message: `Yandex ${service} could not be reached.`,
      route: routeForService(service),
      durationMs: Date.now() - startedAt,
      metadata: { provider: "yandex", reason: code, errorType: error instanceof Error ? error.name : "UnknownError" },
    })
    throw new YandexApiError(service, null, code)
  }
}

async function capture<T>(operation: () => Promise<T>) {
  try {
    return { ok: true, value: await operation(), statusCode: 200, errorCode: null as string | null }
  } catch (error) {
    return {
      ok: false,
      value: null as T | null,
      statusCode: error instanceof YandexApiError ? error.statusCode : null,
      errorCode: error instanceof YandexApiError ? error.code : "unknown_error",
    }
  }
}

export async function hasGeocoderKey() {
  return Boolean(await getYandexGeocoderApiKey())
}

export async function searchAddresses(query: string, apiKey?: string | null): Promise<AddressSuggestion[]> {
  const key = apiKey?.trim() || await getYandexGeocoderApiKey()
  if (!key) return []

  const parameters = new URLSearchParams({ apikey: key, text: query, lang: "ru_RU", results: "5" })
  const response = await requestYandex(`https://suggest-maps.yandex.ru/v1/suggest?${parameters}`, "geosuggest", 5000)
  const data = await response.json() as YandexSuggestResponse
  const labels = (data.results ?? []).flatMap((result) => {
    const title = result.title?.text?.trim()
    const subtitle = result.subtitle?.text?.trim()
    const label = [title, subtitle].filter(Boolean).join(", ")
    return label ? [label] : []
  })
  return [...new Set(labels)].map((label) => ({ label }))
}

export async function geocodeAddress(address: string, apiKey?: string | null) {
  const key = apiKey?.trim() || await getYandexGeocoderApiKey()
  if (!key) return null

  const parameters = new URLSearchParams({
    apikey: key,
    geocode: address,
    format: "json",
    lang: "ru_RU",
    results: "1",
  })
  const response = await requestYandex(`https://geocode-maps.yandex.ru/1.x/?${parameters}`, "geocoder", 6000)
  const data = await response.json() as YandexGeocoderResponse
  const feature = data.response?.GeoObjectCollection?.featureMember?.[0]?.GeoObject
  const point = feature?.Point?.pos?.split(" ").map(Number)
  const longitude = point?.[0]
  const latitude = point?.[1]
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return null
  return { latitude: latitude as number, longitude: longitude as number }
}

export async function testYandexConnection() {
  const key = await getYandexGeocoderApiKey()
  if (!key) {
    return {
      configured: false,
      geosuggest: { ok: false, statusCode: null, resultCount: 0, errorCode: "missing_key" },
      geocoder: { ok: false, statusCode: null, coordinatesFound: false, errorCode: "missing_key" },
    }
  }

  const [suggestTest, geocoderTest] = await Promise.all([
    capture(() => searchAddresses("Москва", key)),
    capture(() => geocodeAddress("Москва", key)),
  ])
  const coordinatesFound = Boolean(geocoderTest.value)
  return {
    configured: true,
    geosuggest: {
      ok: suggestTest.ok,
      statusCode: suggestTest.statusCode,
      resultCount: suggestTest.value?.length ?? 0,
      errorCode: suggestTest.errorCode,
    },
    geocoder: {
      ok: geocoderTest.ok && coordinatesFound,
      statusCode: geocoderTest.statusCode,
      coordinatesFound,
      errorCode: geocoderTest.ok && !coordinatesFound ? "no_coordinates" : geocoderTest.errorCode,
    },
  }
}

export function distanceInKm(
  origin: { latitude: number; longitude: number },
  destination: { latitude: number; longitude: number },
) {
  const earthRadiusKm = 6371.0088
  const radians = (degrees: number) => (degrees * Math.PI) / 180
  const latitudeDelta = radians(destination.latitude - origin.latitude)
  const longitudeDelta = radians(destination.longitude - origin.longitude)
  const firstLatitude = radians(origin.latitude)
  const secondLatitude = radians(destination.latitude)
  const haversine = Math.sin(latitudeDelta / 2) ** 2
    + Math.cos(firstLatitude) * Math.cos(secondLatitude) * Math.sin(longitudeDelta / 2) ** 2
  return earthRadiusKm * 2 * Math.atan2(Math.sqrt(haversine), Math.sqrt(1 - haversine))
}
