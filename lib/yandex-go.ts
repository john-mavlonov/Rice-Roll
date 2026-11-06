import type { PublicDeliverySettings } from "@/lib/storefront"

const CHECK_PRICE_URL = "https://b2b.taxi.yandex.net/b2b/cargo/integration/v2/check-price"
const SUPPORTED_TAXI_CLASSES = new Set(["courier", "express", "cargo"])
const SUPPORTED_CARGO_TYPES = new Set(["van", "lcv_m", "lcv_l", "lcv_xl"])

export class YandexGoApiError extends Error {
  constructor(
    readonly code: "missing_token" | "invalid_settings" | "http_error" | "timeout" | "network_error" | "invalid_response" | "unsupported_currency",
    readonly statusCode: number | null = null,
  ) {
    super(`Yandex Go price request failed: ${code}`)
    this.name = "YandexGoApiError"
  }
}

type Coordinates = { latitude: number; longitude: number }
type NumericDeliverySetting = string | number | { toString(): string }
type YandexGoDeliveryOptions = Pick<PublicDeliverySettings,
  | "yandexGoTaxiClass" | "yandexGoCargoType" | "yandexGoCargoLoaders"
  | "yandexGoProCourier" | "yandexGoThermobag" | "yandexGoAutoCourier" | "yandexGoSkipDoorToDoor"
> & {
  yandexGoPackageLength: NumericDeliverySetting
  yandexGoPackageWidth: NumericDeliverySetting
  yandexGoPackageHeight: NumericDeliverySetting
  yandexGoPackageWeight: NumericDeliverySetting
}
type CheckPriceResponse = {
  price?: string | number
  currency_rules?: { code?: string }
  eta?: string
}

export type YandexGoPrice = {
  priceCents: number
  eta: string | null
}

function priceToCents(value: string | number) {
  const normalized = String(value).trim()
  const match = normalized.match(/^(\d{1,9})(?:\.(\d{1,2}))?$/)
  if (!match) throw new YandexGoApiError("invalid_response")
  const cents = Number(match[1]) * 100 + Number((match[2] ?? "").padEnd(2, "0"))
  if (!Number.isSafeInteger(cents)) throw new YandexGoApiError("invalid_response")
  return cents
}

function positiveNumber(value: NumericDeliverySetting) {
  const number = Number(String(value))
  if (!Number.isFinite(number) || number <= 0) throw new YandexGoApiError("invalid_settings")
  return number
}

export async function requestYandexGoPrice(input: {
  token: string
  delivery: YandexGoDeliveryOptions
  origin: Coordinates
  destination: Coordinates
  pickupAddress: string
  dropoffAddress: string
}, fetcher: typeof fetch = fetch): Promise<YandexGoPrice> {
  const { token, delivery, origin, destination } = input
  if (!token.trim() || input.pickupAddress.trim().length < 4 || input.dropoffAddress.trim().length < 4) {
    throw new YandexGoApiError("invalid_settings")
  }
  if (!SUPPORTED_TAXI_CLASSES.has(delivery.yandexGoTaxiClass)) throw new YandexGoApiError("invalid_settings")
  if (delivery.yandexGoTaxiClass === "cargo" && !SUPPORTED_CARGO_TYPES.has(delivery.yandexGoCargoType)) {
    throw new YandexGoApiError("invalid_settings")
  }
  if (![origin.latitude, origin.longitude, destination.latitude, destination.longitude].every(Number.isFinite)) {
    throw new YandexGoApiError("invalid_settings")
  }

  const options = [
    ...(delivery.yandexGoThermobag ? ["thermobag"] : []),
    ...(delivery.yandexGoAutoCourier ? ["auto_courier"] : []),
  ]
  const requirements: Record<string, unknown> = { taxi_class: delivery.yandexGoTaxiClass }
  if (delivery.yandexGoTaxiClass === "cargo") {
    requirements.cargo_type = delivery.yandexGoCargoType
    requirements.cargo_loaders = Math.min(2, Math.max(0, Math.floor(delivery.yandexGoCargoLoaders)))
  } else {
    requirements.pro_courier = delivery.yandexGoProCourier
  }
  if (options.length) requirements.cargo_options = options

  const body = {
    route_points: [
      { id: 1, coordinates: [origin.longitude, origin.latitude], fullname: input.pickupAddress.trim() },
      { id: 2, coordinates: [destination.longitude, destination.latitude], fullname: input.dropoffAddress.trim() },
    ],
    items: [{
      size: {
        length: positiveNumber(delivery.yandexGoPackageLength),
        width: positiveNumber(delivery.yandexGoPackageWidth),
        height: positiveNumber(delivery.yandexGoPackageHeight),
      },
      weight: positiveNumber(delivery.yandexGoPackageWeight),
      quantity: 1,
      pickup_point: 1,
      dropoff_point: 2,
    }],
    requirements,
    skip_door_to_door: delivery.yandexGoSkipDoorToDoor,
  }

  let response: Response
  try {
    response = await fetcher(CHECK_PRICE_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
        "Accept-Language": "ru",
      },
      body: JSON.stringify(body),
      cache: "no-store",
      signal: AbortSignal.timeout(8_000),
    })
  } catch (error) {
    if (error instanceof YandexGoApiError) throw error
    const code = error instanceof Error && error.name === "TimeoutError" ? "timeout" : "network_error"
    throw new YandexGoApiError(code)
  }

  if (!response.ok) throw new YandexGoApiError("http_error", response.status)

  let result: CheckPriceResponse
  try {
    result = await response.json() as CheckPriceResponse
  } catch {
    throw new YandexGoApiError("invalid_response", response.status)
  }
  if (result.currency_rules?.code && result.currency_rules.code !== "RUB") {
    throw new YandexGoApiError("unsupported_currency", response.status)
  }
  if (result.price === undefined || result.price === null) throw new YandexGoApiError("invalid_response", response.status)

  return {
    priceCents: priceToCents(result.price),
    eta: typeof result.eta === "string" ? result.eta.slice(0, 80) : null,
  }
}

