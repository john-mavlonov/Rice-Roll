import { prisma } from "@/lib/db"
import { toCents } from "@/lib/format"

export type AnalyticsGrouping = "day" | "week"

export type AnalyticsRange = {
  from: string
  to: string
  startAt: Date
  endAt: Date
  limited: boolean
}

export type OrderAnalytics = {
  orderCount: number
  revenueCents: number
  averageOrderCents: number
  unitsSold: number
  chart: { key: string; label: string; orderCount: number; revenueCents: number }[]
  popularProducts: { key: string; name: string; units: number; orderCount: number; revenueCents: number }[]
}

function dateKeyInZone(date: Date, timeZone: string) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date)
  const part = (type: string) => parts.find((entry) => entry.type === type)?.value ?? ""
  return `${part("year")}-${part("month")}-${part("day")}`
}

function isDateKey(value: string | undefined): value is string {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const date = new Date(`${value}T00:00:00.000Z`)
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value
}

function addDays(dateKey: string, days: number) {
  const date = new Date(`${dateKey}T12:00:00.000Z`)
  date.setUTCDate(date.getUTCDate() + days)
  return date.toISOString().slice(0, 10)
}

function localMidnightToUtc(dateKey: string, timeZone: string) {
  const [year, month, day] = dateKey.split("-").map(Number)
  const target = Date.UTC(year, month - 1, day)
  let guess = target

  for (let attempt = 0; attempt < 4; attempt += 1) {
    const parts = new Intl.DateTimeFormat("en-US", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hourCycle: "h23",
    }).formatToParts(new Date(guess))
    const part = (type: string) => Number(parts.find((entry) => entry.type === type)?.value ?? 0)
    const representedAsUtc = Date.UTC(part("year"), part("month") - 1, part("day"), part("hour"), part("minute"), part("second"))
    const next = guess + target - representedAsUtc
    if (next === guess) break
    guess = next
  }

  return new Date(guess)
}

export function resolveAnalyticsRange(fromValue: string | undefined, toValue: string | undefined, timeZone: string): AnalyticsRange {
  const today = dateKeyInZone(new Date(), timeZone)
  let to = isDateKey(toValue) ? toValue : today
  let from = isDateKey(fromValue) ? fromValue : addDays(to, -29)

  if (from > to) [from, to] = [to, from]

  let limited = false
  const spanDays = Math.round((Date.parse(`${to}T12:00:00.000Z`) - Date.parse(`${from}T12:00:00.000Z`)) / 86_400_000)
  if (spanDays > 365) {
    from = addDays(to, -365)
    limited = true
  }

  return {
    from,
    to,
    startAt: localMidnightToUtc(from, timeZone),
    endAt: localMidnightToUtc(addDays(to, 1), timeZone),
    limited,
  }
}

function mondayOf(dateKey: string) {
  const weekday = new Date(`${dateKey}T12:00:00.000Z`).getUTCDay()
  return addDays(dateKey, -((weekday + 6) % 7))
}

function shortDate(dateKey: string) {
  const [year, month, day] = dateKey.split("-").map(Number)
  return new Intl.DateTimeFormat("ru-RU", { day: "2-digit", month: "short", timeZone: "UTC" }).format(new Date(Date.UTC(year, month - 1, day, 12)))
}

export async function getOrderAnalytics(range: AnalyticsRange, grouping: AnalyticsGrouping, timeZone: string): Promise<OrderAnalytics> {
  const orders = await prisma.order.findMany({
    where: { createdAt: { gte: range.startAt, lt: range.endAt } },
    select: {
      id: true,
      createdAt: true,
      total: true,
      items: {
        select: {
          productId: true,
          productName: true,
          quantity: true,
          lineTotal: true,
          product: { select: { name: true } },
        },
      },
    },
    orderBy: { createdAt: "asc" },
  })

  const firstBucket = grouping === "week" ? mondayOf(range.from) : range.from
  const lastBucket = grouping === "week" ? mondayOf(range.to) : range.to
  const step = grouping === "week" ? 7 : 1
  const buckets = new Map<string, { key: string; label: string; orderCount: number; revenueCents: number }>()

  for (let key = firstBucket; key <= lastBucket; key = addDays(key, step)) {
    const bucketEnd = grouping === "week" ? addDays(key, 6) : key
    const label = grouping === "week" ? `${shortDate(key)}–${shortDate(bucketEnd)}` : shortDate(key)
    buckets.set(key, { key, label, orderCount: 0, revenueCents: 0 })
  }

  const products = new Map<string, { key: string; name: string; units: number; orderIds: Set<string>; revenueCents: number }>()
  let revenueCents = 0
  let unitsSold = 0

  for (const order of orders) {
    const dateKey = dateKeyInZone(order.createdAt, timeZone)
    const bucketKey = grouping === "week" ? mondayOf(dateKey) : dateKey
    const bucket = buckets.get(bucketKey)
    if (bucket) {
      bucket.orderCount += 1
      const amount = toCents(order.total.toString())
      bucket.revenueCents += amount
      revenueCents += amount
    }

    for (const item of order.items) {
      const productName = item.product?.name ?? item.productName
      const key = item.productId ?? `deleted:${item.productName.toLocaleLowerCase("ru-RU")}`
      const current = products.get(key) ?? { key, name: productName, units: 0, orderIds: new Set<string>(), revenueCents: 0 }
      current.name = productName
      current.units += item.quantity
      current.orderIds.add(order.id)
      current.revenueCents += toCents(item.lineTotal.toString())
      products.set(key, current)
      unitsSold += item.quantity
    }
  }

  const chart = [...buckets.values()]
  const popularProducts = [...products.values()]
    .map(({ orderIds, ...product }) => ({ ...product, orderCount: orderIds.size }))
    .sort((left, right) => right.units - left.units || right.revenueCents - left.revenueCents)
    .slice(0, 10)

  return {
    orderCount: orders.length,
    revenueCents,
    averageOrderCents: orders.length ? Math.round(revenueCents / orders.length) : 0,
    unitsSold,
    chart,
    popularProducts,
  }
}
