import { toCents } from "@/lib/format"

export type DeliveryQuote = {
  inZone: boolean
  extraKm: number
  feeCents: number
}

/**
 * Inside the delivery radius delivery is free. Outside it, every started
 * kilometre beyond the radius is charged at `extraKmFee`.
 */
export function quoteDelivery(input: { distanceKm: number; radiusKm: number | string; extraKmFee: number | string }): DeliveryQuote {
  const radius = Number(input.radiusKm)
  const distance = Number(input.distanceKm)
  if (!Number.isFinite(distance) || !Number.isFinite(radius) || distance <= radius) {
    return { inZone: true, extraKm: 0, feeCents: 0 }
  }
  const extraKm = Math.ceil(Math.round((distance - radius) * 1000) / 1000)
  return { inZone: false, extraKm, feeCents: extraKm * toCents(input.extraKmFee) }
}
