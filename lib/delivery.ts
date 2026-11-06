import { toCents } from "@/lib/format"

export type DeliveryQuote = {
  inZone: boolean
  extraKm: number
  chargedKm: number
  feeCents: number
  freeDeliveryByThreshold: boolean
  remainingToFreeCents: number
}

export function quoteDelivery(input: {
  distanceKm: number
  radiusKm: number | string
  extraKmFee: number | string
  subtotalCents: number
  minimumOrder: number | string
  deliveryPerKmEnabled: boolean
  freeDeliveryThresholdEnabled: boolean
}): DeliveryQuote {
  const radius = Number(input.radiusKm)
  const distance = Number(input.distanceKm)
  const safeDistance = Number.isFinite(distance) && distance > 0 ? distance : 0
  const inZone = Number.isFinite(radius) && safeDistance <= radius
  const extraKm = Number.isFinite(radius) && safeDistance > radius
    ? Math.ceil(Math.round((safeDistance - radius) * 1000) / 1000)
    : 0
  const chargedKm = Math.ceil(Math.round(safeDistance * 1000) / 1000)
  const subtotalCents = Math.max(0, Math.floor(input.subtotalCents))
  const minimumOrderCents = Math.max(0, toCents(input.minimumOrder))
  const freeDeliveryByThreshold = input.freeDeliveryThresholdEnabled && subtotalCents >= minimumOrderCents
  const remainingToFreeCents = input.freeDeliveryThresholdEnabled
    ? Math.max(0, minimumOrderCents - subtotalCents)
    : 0
  const feeCents = input.deliveryPerKmEnabled && !freeDeliveryByThreshold
    ? chargedKm * Math.max(0, toCents(input.extraKmFee))
    : 0

  return {
    inZone,
    extraKm,
    chargedKm,
    feeCents,
    freeDeliveryByThreshold,
    remainingToFreeCents,
  }
}
