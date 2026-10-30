import type { Metadata } from "next"
import { CheckoutForm } from "@/components/shop/checkout-form"
import { DatabaseNotice } from "@/components/shop/database-notice"
import { getRestaurantStatus } from "@/lib/schedule"
import { getStoreContext } from "@/lib/storefront"

export const metadata: Metadata = { title: "Оформление заказа" }
export const dynamic = "force-dynamic"

export default async function CheckoutPage() {
  const context = await getStoreContext()
  if (!context.databaseReady) return <div className="mx-auto max-w-[1440px] px-4 py-10 sm:px-6 lg:px-10"><DatabaseNotice /></div>
  const status = getRestaurantStatus(context.settings, context.workingHours)
  return (
    <div className="mx-auto max-w-[1440px] px-4 pb-16 pt-10 sm:px-6 sm:pt-14 lg:px-10">
      <header className="mb-8 max-w-2xl"><p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-store-accent">ПОСЛЕДНИЙ ШАГ</p><h1 className="font-display mt-2 text-4xl font-medium tracking-[-0.04em] sm:text-5xl">Оформление заказа</h1><p className="mt-3 text-sm leading-6 text-muted-foreground">Мы проверим актуальность блюд и подтвердим детали перед приготовлением.</p></header>
      <CheckoutForm status={status} delivery={context.delivery} geocoderConfigured={context.geocoderConfigured} />
    </div>
  )
}
