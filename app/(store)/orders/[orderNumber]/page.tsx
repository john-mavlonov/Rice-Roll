import type { Metadata } from "next"
import { getCustomerDataCookiePluginSettings } from "@/lib/customer-data-cookie"
import { getOrderAccessVerifier } from "@/lib/order-access"
import { isDatabaseConfigured, prisma } from "@/lib/db"
import { getStoreContext } from "@/lib/storefront"
import { OrderDetailsView, type OrderDetailsData } from "@/components/shop/order-details-view"

export const metadata: Metadata = {
  title: "Информация о заказе",
  robots: { index: false, follow: false },
}

export const dynamic = "force-dynamic"
export const revalidate = 0

type RouteParams = Promise<{ orderNumber: string }>

export default async function OrderDetailsPage({ params }: { params: RouteParams }) {
  const { orderNumber } = await params
  let order: OrderDetailsData | null = null

  if (isDatabaseConfigured()) {
    try {
      const savedOrder = await prisma.order.findUnique({
        where: { orderNumber },
        include: { items: { orderBy: { productName: "asc" } } },
      })

      if (savedOrder) {
        const access = await getOrderAccessVerifier()
        if (access.canAccess(savedOrder)) {
          order = {
            orderNumber: savedOrder.orderNumber,
            createdAt: savedOrder.createdAt.toISOString(),
            fulfillment: savedOrder.fulfillment,
            paymentMethod: savedOrder.paymentMethod,
            orderStatus: savedOrder.orderStatus,
            outOfZone: savedOrder.outOfZone,
            addressVerificationStatus: savedOrder.addressVerificationStatus,
            customerName: savedOrder.customerName,
            phone: savedOrder.phone,
            address: savedOrder.address,
            comment: savedOrder.comment,
            scheduledFor: savedOrder.scheduledFor?.toISOString() ?? null,
            subtotal: savedOrder.subtotal.toString(),
            discountAmount: savedOrder.discountAmount.toString(),
            deliveryFee: savedOrder.deliveryFee.toString(),
            total: savedOrder.total.toString(),
            items: savedOrder.items.map((item) => ({
              productId: item.productId,
              name: item.productName,
              imageUrl: item.imageUrl,
              imageAlt: item.productName,
              quantity: item.quantity,
              unitPrice: item.unitPrice.toString(),
              lineTotal: item.lineTotal.toString(),
            })),
          }
        }
      }
    } catch {
      order = null
    }
  }

  const [store, customerDataPlugin] = await Promise.all([
    getStoreContext(),
    getCustomerDataCookiePluginSettings(),
  ])

  return (
    <OrderDetailsView
      orderNumber={orderNumber}
      order={order}
      payment={store.payment}
      timeZone={store.settings.timeZone}
      restaurantAddress={store.settings.address || store.delivery.restaurantAddress}
      customerDataPluginEnabled={customerDataPlugin.enabled}
    />
  )
}
