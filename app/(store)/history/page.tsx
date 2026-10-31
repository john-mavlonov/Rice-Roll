import type { Metadata } from "next"
import { OrderHistory } from "@/components/shop/order-history"
import { getStoreContext } from "@/lib/storefront"

export const metadata: Metadata = { title: "История заказов" }

export default async function HistoryPage() {
  const { settings } = await getStoreContext()

  return (
    <div className="mx-auto max-w-[1440px] px-4 pb-16 pt-10 sm:px-6 sm:pt-14 lg:px-10">
      <header className="mb-8 max-w-2xl"><p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-store-accent">НА ЭТОМ УСТРОЙСТВЕ</p><h1 className="font-display mt-2 text-4xl font-medium tracking-[-0.04em] sm:text-5xl">История заказов</h1><p className="mt-3 text-sm leading-6 text-muted-foreground">Сохраняем ваши заказы в браузере, чтобы любимое можно было повторить в один шаг.</p></header>
      <OrderHistory timeZone={settings.timeZone} />
    </div>
  )
}
