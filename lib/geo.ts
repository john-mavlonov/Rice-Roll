export type AddressSuggestion = {
  label: string
  latitude: number
  longitude: number
}

type YandexFeature = {
  GeoObject?: {
    Point?: { pos?: string }
    metaDataProperty?: {
      GeocoderMetaData?: { text?: string }
    }
  }
}

type YandexResponse = {
  response?: {
    GeoObjectCollection?: {
      featureMember?: YandexFeature[]
    }
  }
}

function getApiKey() {
  return process.env.YANDEX_GEOCODER_API_KEY?.trim()
}

export function hasGeocoderKey() {
  return Boolean(getApiKey())
}

export async function searchAddresses(query: string): Promise<AddressSuggestion[]> {
  const apiKey = getApiKey()
  if (!apiKey) return []

  const parameters = new URLSearchParams({
    apikey: apiKey,
    geocode: query,
    format: "json",
    lang: "ru_RU",
    results: "5",
  })
  const response = await fetch(`https://geocode-maps.yandex.ru/1.x/?${parameters}`, {
    cache: "no-store",
    signal: AbortSignal.timeout(8000),
  })
  if (!response.ok) throw new Error("Geocoder request failed")

  const data = await response.json() as YandexResponse
  const features = data.response?.GeoObjectCollection?.featureMember ?? []
  return features.flatMap((feature) => {
    const item = feature.GeoObject
    const point = item?.Point?.pos?.split(" ").map(Number)
    const longitude = point?.[0]
    const latitude = point?.[1]
    const label = item?.metaDataProperty?.GeocoderMetaData?.text
    if (!label || !Number.isFinite(latitude) || !Number.isFinite(longitude)) return []
    return [{ label, latitude: latitude as number, longitude: longitude as number }]
  })
}

export async function geocodeAddress(address: string) {
  const suggestions = await searchAddresses(address)
  const exact = suggestions.find((suggestion) => suggestion.label.toLowerCase() === address.trim().toLowerCase())
  return exact ?? suggestions[0] ?? null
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
