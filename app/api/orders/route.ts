import { randomBytes } from "node:crypto"
import { NextResponse } from "next/server"
import { Prisma, type Prisma as PrismaTypes } from "@prisma/client"
import { prisma, isDatabaseConfigured } from "@/lib/db"
import { orderSchema } from "@/lib/schemas"
import { distanceInKm, geocodeAddress } from "@/lib/geo"
import { getYandexGeocoderApiKey } from "@/lib/integrations"
import { fromCents, toCents } from "@/lib/format"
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
  const clientAddress = getClientAddress(request.headers)
  const limit = consumeRateLimit(`orders:${clientAddress}`, 8, 15 * 60_000)
  if (!limit.allowed) return errorResponse("Слишком много попыток. Пожалуйста, попробуйте позже.", 429)
  if (!isDatabaseConfigured()) return errorResponse("Оформление заказов временно недоступно: проверьте подключение SQLite.", 503)

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return errorResponse("Некорректные данные заказа.", 400)
  }
  const parsed = orderSchema.safeParse(body)
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Проверьте данные заказа." }, { status: 400 })
  const input = parsed.data
  if (input.website) return NextResponse.json({ ok: true }, { status: 202 })

  try {
    const existing = await prisma.order.findUnique({ where: { idempotencyKey: input.idempotencyKey }, select: { orderNumber: true, total: true, outOfZone: true } })
    if (existing) return NextResponse.json({ orderNumber: existing.orderNumber, total: existing.total.toString(), outOfZone: existing.outOfZone })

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
    let savedAddress: string | null = null
    if (input.fulfillment === "DELIVERY") {
      const apiKey = await getYandexGeocoderApiKey()
      if (!apiKey || delivery.latitude === null || delivery.longitude === null) {
        return errorResponse("Доставка ещё не настроена. Укажите адрес ресторана и ключ Яндекса в админке.", 503)
      }
      const destination = await geocodeAddress(input.address, apiKey)
      if (!destination) return errorResponse("Не удалось проверить адрес. Уточните его и попробуйте снова.", 400)
      distanceKm = distanceInKm({ latitude: delivery.latitude, longitude: delivery.longitude }, destination)
      outOfZone = distanceKm > Number(delivery.radiusKm)
      savedAddress = input.address
    }

    const feeCents = input.fulfillment === "DELIVERY" ? toCents(delivery.deliveryFee) : 0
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
        const duplicate = await prisma.order.findUnique({ where: { idempotencyKey: input.idempotencyKey }, select: { orderNumber: true, total: true, outOfZone: true } })
        if (duplicate) return NextResponse.json({ orderNumber: duplicate.orderNumber, total: duplicate.total.toString(), outOfZone: duplicate.outOfZone })
      }
      throw error
    }

    try {
      await sendTelegramOrder(order)
      await prisma.order.update({ where: { id: order.id }, data: { telegramSentAt: new Date(), telegramError: null } })
    } catch (error) {
      console.error("[nami] Telegram notification failed", order.orderNumber, error instanceof Error ? error.message : "unknown error")
      await prisma.order.update({ where: { id: order.id }, data: { telegramError: "Не удалось отправить уведомление в Telegram." } }).catch(() => undefined)
    }

    return NextResponse.json({ orderNumber: order.orderNumber, total: order.total.toString(), outOfZone: order.outOfZone }, { status: 201, headers: { "Cache-Control": "no-store" } })
  } catch (error) {
    console.error("[nami] Order creation failed", error instanceof Error ? error.message : "unknown error")
    return errorResponse("Не удалось сохранить заказ. Проверьте настройки базы данных и попробуйте ещё раз.", 500)
  }
}
