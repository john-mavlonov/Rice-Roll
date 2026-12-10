import { prisma } from "@/lib/db"
import { MAX_CART_ITEMS } from "@/lib/schemas"

export async function GET(request: Request) {
  const ids = new URL(request.url).searchParams.getAll("id")
  if (!ids.length || ids.length > MAX_CART_ITEMS || ids.some(id => !id || id.length > 100)) {
    return Response.json({ error: "Некорректная корзина" }, { status: 400 })
  }
  const [products, delivery] = await Promise.all([
    prisma.product.findMany({ where: { id: { in: ids }, status: "ACTIVE" }, select: { id: true, price: true, excludeFromPickupDiscount: true } }),
    prisma.deliverySettings.findUnique({ where: { id: "default" }, select: { pickupDiscountPercent: true, pickupEnabled: true } }),
  ])
  return Response.json({ products, percent: delivery?.pickupEnabled ? delivery.pickupDiscountPercent : 0 }, { headers: { "Cache-Control": "no-store" } })
}
