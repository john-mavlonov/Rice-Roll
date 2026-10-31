import { getYandexGeocoderApiKey } from "@/lib/integrations"

export type AddressSuggestion = { label: string }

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

export async function hasGeocoderKey() {
  return Boolean(await getYandexGeocoderApiKey())
}

export async function searchAddresses(query: string, apiKey?: string | null): Promise<AddressSuggestion[]> {
  const key = apiKey ?? await getYandexGeocoderApiKey()
  if (!key) return []

  const parameters = new URLSearchParams({ apikey: key, text: query, lang: "ru_RU", results: "5" })
  const response = await fetch(`https://suggest-maps.yandex.ru/v1/suggest?${parameters}`, {
    cache: "no-store",
    signal: AbortSignal.timeout(5000),
  })
  if (!response.ok) throw new Error("Yandex Geosuggest request failed")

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
  const key = apiKey ?? await getYandexGeocoderApiKey()
  if (!key) return null

  const parameters = new URLSearchParams({
    apikey: key,
    geocode: address,
    format: "json",
    lang: "ru_RU",
    results: "1",
  })
  const response = await fetch(`https://geocode-maps.yandex.ru/1.x/?${parameters}`, {
    cache: "no-store",
    signal: AbortSignal.timeout(6000),
  })
  if (!response.ok) throw new Error("Yandex Geocoder request failed")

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
  if (!key) return { configured: false, suggestionCount: 0, geocoderWorks: false }
  const [suggestions, geocoded] = await Promise.all([
    searchAddresses("Москва", key),
    geocodeAddress("Москва", key),
  ])
  return { configured: true, suggestionCount: suggestions.length, geocoderWorks: Boolean(geocoded) }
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
