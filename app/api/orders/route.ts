import { randomBytes } from "node:crypto"
import { NextResponse } from "next/server"
import { Prisma, type Prisma as PrismaTypes } from "@prisma/client"
import { prisma, isDatabaseConfigured } from "@/lib/db"
import { orderSchema } from "@/lib/schemas"
import { distanceInKm, geocodeAddress, YandexApiError } from "@/lib/geo"
import { getYandexGeocoderApiKey } from "@/lib/integrations"
import { fromCents, toCents } from "@/lib/format"
import { quoteDelivery } from "@/lib/delivery"
import { logAppEvent } from "@/lib/app-logger"
import { consumeRateLimit, getClientAddress } from "@/lib/rate-limit"
import { getRestaurantStatus } from "@/lib/schedule"
import { sendTelegramOrder } from "@/lib/telegram"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

const orderWithItems = { items: { orderBy: { productName: "asc" as const } } }
type SavedOrder = PrismaTypes.OrderGetPayload<{ include: typeof orderWithItems }>

function newOrderNumber() {
  const date = new Date().toISOString().slice(2, 10).replaceAll("-", "")
  return `NAMI-${date}-${randomBytes(5).toString("hex").toUpperCase()}`
}

function errorResponse(message: string, status: number) {
  return NextResponse.json({ error: message }, { status, headers: { "Cache-Control": "no-store" } })
}

export async function POST(request: Request) {
  const startedAt = Date.now()
  const clientAddress = getClientAddress(request.headers)
  const limit = consumeRateLimit(`orders:${clientAddress}`, 8, 15 * 60_000)
  if (!limit.allowed) {
    await logAppEvent({ level: "WARN", category: "orders", event: "order.rate_limited", message: "Order submission was rate limited.", route: "/api/orders", statusCode: 429 })
    return errorResponse("Слишком много попыток. Пожалуйста, попробуйте позже.", 429)
  }
  if (!isDatabaseConfigured()) {
    await logAppEvent({ level: "ERROR", category: "database", event: "order.database_unconfigured", message: "Order submission was blocked because the database URL is missing.", route: "/api/orders", statusCode: 503 })
    return errorResponse("Оформление заказов временно недоступно: проверьте подключение SQLite.", 503)
  }

  let body: unknown
  try {
    body = await request.json()
  } catch {
    await logAppEvent({ level: "WARN", category: "orders", event: "order.invalid_json", message: "Order request body was not valid JSON.", route: "/api/orders", statusCode: 400 })
    return errorResponse("Некорректные данные заказа.", 400)
  }
  const parsed = orderSchema.safeParse(body)
  if (!parsed.success) {
    await logAppEvent({ level: "WARN", category: "orders", event: "order.validation_failed", message: "Order request did not pass input validation.", route: "/api/orders", statusCode: 400, metadata: { issueCount: parsed.error.issues.length } })
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Проверьте данные заказа." }, { status: 400 })
  }
  const input = parsed.data
  if (input.website) return NextResponse.json({ ok: true }, { status: 202 })

  try {
    const existing = await prisma.order.findUnique({ where: { idempotencyKey: input.idempotencyKey }, select: { orderNumber: true, total: true, outOfZone: true, addressVerificationStatus: true } })
    if (existing) return NextResponse.json({ orderNumber: existing.orderNumber, total: existing.total.toString(), outOfZone: existing.outOfZone, addressVerificationStatus: existing.addressVerificationStatus })

    const [settings, delivery, workingHours] = await Promise.all([
      prisma.storeSettings.findUnique({ where: { id: "default" } }),
      prisma.deliverySettings.findUnique({ where: { id: "default" } }),
      prisma.workingHours.findMany({ orderBy: { weekday: "asc" } }),
    ])
    if (!settings || !delivery) return errorResponse("Настройки ресторана ещё не заполнены.", 503)
    const status = getRestaurantStatus({ acceptingOrders: settings.acceptingOrders, timeZone: settings.timeZone }, workingHours)
    if (!status.isOpen) return errorResponse(status.label, 409)
    if (input.fulfillment === "PICKUP" && !delivery.pickupEnabled) return errorResponse("Самовывоз сейчас недоступен.", 409)
    if (input.fulfillment === "DELIVERY" && !delivery.deliveryEnabled) return errorResponse("Доставка сейчас недоступна.", 409)
    if (input.fulfillment === "DELIVERY" && input.paymentMethod !== "TRANSFER") return errorResponse("Для доставки доступна оплата переводом.", 400)

    const uniqueItems = new Map<string, number>()
    for (const item of input.items) uniqueItems.set(item.productId, (uniqueItems.get(item.productId) ?? 0) + item.quantity)
    if ([...uniqueItems.values()].some((quantity) => quantity > 50)) return errorResponse("Количество одной позиции не может превышать 50.", 400)

    const productIds = [...uniqueItems.keys()]
    const products = await prisma.product.findMany({
      where: { id: { in: productIds }, status: "ACTIVE" },
      include: { images: { orderBy: { sortOrder: "asc" }, take: 1 } },
    })
    if (products.length !== productIds.length) return errorResponse("Некоторые блюда больше недоступны. Обновите меню и корзину.", 409)

    let subtotalCents = 0
    for (const product of products) subtotalCents += toCents(product.price) * (uniqueItems.get(product.id) ?? 0)
    if (input.fulfillment === "DELIVERY" && subtotalCents < toCents(delivery.minimumOrder)) {
      return errorResponse(`Минимальная сумма доставки — ${delivery.minimumOrder.toString()} ₽.`, 400)
    }

    let distanceKm: number | null = null
    let outOfZone = false
    let feeCents = 0
    let savedAddress: string | null = null
    let addressVerificationStatus = "NOT_REQUIRED"
    if (input.fulfillment === "DELIVERY") {
      savedAddress = input.address
      addressVerificationStatus = "MANUAL_REVIEW"
      const apiKey = await getYandexGeocoderApiKey()
      const hasRestaurantCoordinates = delivery.latitude !== null && delivery.longitude !== null

      if (!apiKey || !hasRestaurantCoordinates) {
        const reason = !apiKey ? "missing_api_key" : "restaurant_coordinates_missing"
        await logAppEvent({ level: "WARN", category: "orders", event: "order.address_manual_review", message: "Delivery order accepted without automatic address verification.", route: "/api/orders", statusCode: 200, durationMs: Date.now() - startedAt, metadata: { reason, hasRestaurantCoordinates } })
      } else {
        try {
          const destination = await geocodeAddress(input.address, apiKey)
          if (destination) {
            distanceKm = distanceInKm({ latitude: delivery.latitude!, longitude: delivery.longitude! }, destination)
            const quote = quoteDelivery({ distanceKm, radiusKm: delivery.radiusKm.toString(), extraKmFee: delivery.extraKmFee.toString() })
            outOfZone = !quote.inZone
            feeCents = quote.feeCents
            addressVerificationStatus = "VERIFIED"
            await logAppEvent({ level: "INFO", category: "orders", event: "order.address_verified", message: "Delivery address was verified by the geocoder.", route: "/api/orders", statusCode: 200, durationMs: Date.now() - startedAt, metadata: { outOfZone, extraKm: quote.extraKm, deliveryFeeCents: quote.feeCents } })
          } else {
            await logAppEvent({ level: "WARN", category: "orders", event: "order.address_manual_review", message: "Geocoder returned no coordinates; delivery order accepted for manual review.", route: "/api/orders", statusCode: 200, durationMs: Date.now() - startedAt, metadata: { reason: "address_unresolved" } })
          }
        } catch (error) {
          await logAppEvent({ level: "WARN", category: "orders", event: "order.address_manual_review", message: "Geocoder was unavailable; delivery order accepted for manual review.", route: "/api/orders", statusCode: error instanceof YandexApiError ? error.statusCode : 503, durationMs: Date.now() - startedAt, metadata: { provider: "yandex", reason: error instanceof YandexApiError ? error.code : "unknown_error" } })
        }
      }
    }

    const totalCents = subtotalCents + feeCents
    const orderData = {
      orderNumber: newOrderNumber(),
      idempotencyKey: input.idempotencyKey,
      fulfillment: input.fulfillment,
      paymentMethod: input.fulfillment === "DELIVERY" ? "TRANSFER" as const : input.paymentMethod,
      customerName: input.customerName,
      phone: input.phone,
      address: savedAddress,
      distanceKm: distanceKm === null ? null : new Prisma.Decimal(distanceKm.toFixed(2)),
      outOfZone,
      addressVerificationStatus,
      subtotal: new Prisma.Decimal(fromCents(subtotalCents)),
      deliveryFee: new Prisma.Decimal(fromCents(feeCents)),
      total: new Prisma.Decimal(fromCents(totalCents)),
      comment: input.comment || null,
      items: {
        create: products.map((product) => {
          const quantity = uniqueItems.get(product.id) ?? 0
          const unitPriceCents = toCents(product.price)
          return {
            productId: product.id,
            productName: product.name,
            imageUrl: product.images[0]?.url ?? null,
            unitPrice: new Prisma.Decimal(fromCents(unitPriceCents)),
            quantity,
            lineTotal: new Prisma.Decimal(fromCents(unitPriceCents * quantity)),
          }
        }),
      },
    }

    let order: SavedOrder
    try {
      order = await prisma.order.create({ data: orderData, include: orderWithItems })
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
        const duplicate = await prisma.order.findUnique({ where: { idempotencyKey: input.idempotencyKey }, select: { orderNumber: true, total: true, outOfZone: true, addressVerificationStatus: true } })
        if (duplicate) return NextResponse.json({ orderNumber: duplicate.orderNumber, total: duplicate.total.toString(), outOfZone: duplicate.outOfZone, addressVerificationStatus: duplicate.addressVerificationStatus }, { headers: { "Cache-Control": "no-store" } })
      }
      throw error
    }

    await logAppEvent({ level: "INFO", category: "orders", event: "order.created", message: "Order was saved.", route: "/api/orders", statusCode: 201, durationMs: Date.now() - startedAt, metadata: { fulfillment: order.fulfillment, itemCount: order.items.length, verificationStatus: order.addressVerificationStatus } })

    try {
      await sendTelegramOrder(order)
      await prisma.order.update({ where: { id: order.id }, data: { telegramSentAt: new Date(), telegramError: null } })
      await logAppEvent({ level: "INFO", category: "notifications", event: "telegram.order_sent", message: "Order notification was sent to Telegram.", route: "/api/orders", statusCode: 200 })
    } catch (error) {
      await logAppEvent({ level: "WARN", category: "notifications", event: "telegram.order_failed", message: "Order was saved, but its Telegram notification failed.", route: "/api/orders", statusCode: error instanceof Error && "statusCode" in error && typeof error.statusCode === "number" ? error.statusCode : 502, metadata: { errorType: error instanceof Error ? error.name : "UnknownError" } })
      await prisma.order.update({ where: { id: order.id }, data: { telegramError: "Не удалось отправить уведомление в Telegram." } }).catch(() => undefined)
    }

    return NextResponse.json({ orderNumber: order.orderNumber, total: order.total.toString(), outOfZone: order.outOfZone, addressVerificationStatus: order.addressVerificationStatus }, { status: 201, headers: { "Cache-Control": "no-store" } })
  } catch (error) {
    await logAppEvent({ level: "ERROR", category: "orders", event: "order.create_failed", message: "Order could not be completed due to a server error.", route: "/api/orders", statusCode: 500, durationMs: Date.now() - startedAt, metadata: { errorType: error instanceof Error ? error.name : "UnknownError" } })
    return errorResponse("Не удалось сохранить заказ. Проверьте настройки базы данных и попробуйте ещё раз.", 500)
  }
}
