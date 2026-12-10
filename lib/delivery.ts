import { toCents } from "@/lib/format"

export type DeliveryQuote = {
  inZone: boolean
  feeCents: number
  freeDeliveryByThreshold: boolean
  remainingToFreeCents: number
  belowMinimumDeliveryOrder: boolean
  remainingToMinimumCents: number
}

export function calculatePickupDiscountCents(subtotalCents: number, discountPercent: number) {
  const safeSubtotalCents = Number.isFinite(subtotalCents) ? Math.max(0, Math.floor(subtotalCents)) : 0
  const safeDiscountPercent = Number.isFinite(discountPercent) ? Math.min(100, Math.max(0, Math.floor(discountPercent))) : 0
  return Math.round(safeSubtotalCents * safeDiscountPercent / 100)
}

export function quoteDelivery(input: {
  distanceKm: number
  radiusKm: number | string
  deliveryFee: number | string
  subtotalCents: number
  minimumOrder: number | string
  minimumDeliveryOrder: number | string
  freeDeliveryThresholdEnabled: boolean
}): DeliveryQuote {
  const radius = Number(input.radiusKm)
  const distance = Number(input.distanceKm)
  const safeDistance = Number.isFinite(distance) && distance > 0 ? distance : 0
  const inZone = Number.isFinite(radius) && safeDistance <= radius
  const subtotalCents = Math.max(0, Math.floor(input.subtotalCents))
  const minimumOrderCents = Math.max(0, toCents(input.minimumOrder))
  const minimumDeliveryOrderCents = Math.max(0, toCents(input.minimumDeliveryOrder))
  const belowMinimumDeliveryOrder = inZone && minimumDeliveryOrderCents > 0 && subtotalCents < minimumDeliveryOrderCents
  const remainingToMinimumCents = inZone ? Math.max(0, minimumDeliveryOrderCents - subtotalCents) : 0
  const freeDeliveryByThreshold = inZone && input.freeDeliveryThresholdEnabled && subtotalCents >= minimumOrderCents
  const remainingToFreeCents = inZone && input.freeDeliveryThresholdEnabled
    ? Math.max(0, minimumOrderCents - subtotalCents)
    : 0
  const feeCents = inZone && !freeDeliveryByThreshold ? Math.max(0, toCents(input.deliveryFee)) : 0

  return { inZone, feeCents, freeDeliveryByThreshold, remainingToFreeCents, belowMinimumDeliveryOrder, remainingToMinimumCents }
}

export function priceCart(lines: { price: Parameters<typeof toCents>[0]; quantity: number; excludeFromPickupDiscount: boolean }[], percent: number) {
  let subtotalCents = 0
  let eligibleCents = 0
  for (const line of lines) {
    const amount = toCents(line.price) * line.quantity
    subtotalCents += amount
    if (!line.excludeFromPickupDiscount) eligibleCents += amount
  }
  return { subtotalCents, discountCents: calculatePickupDiscountCents(eligibleCents, percent) }
}
