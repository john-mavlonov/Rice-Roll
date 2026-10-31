import Image from "next/image"
import Link from "next/link"
import { ArrowDown, ArrowUpRight, Clock3, Leaf, MapPin, Sparkles, Truck, UtensilsCrossed } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { buttonVariants } from "@/components/ui/button"
import { cn } from "cn"
import type { RestaurantStatus } from "@/lib/schedule"
import type { PublicBanner, PublicDeliverySettings, PublicStoreSettings } from "@/lib/storefront"

export function StoreHero({
  banner,
  settings,
  delivery,
  status,
  geocoderConfigured,
}: {
  banner: PublicBanner
  settings: PublicStoreSettings
  delivery: PublicDeliverySettings
  status: RestaurantStatus
  geocoderConfigured: boolean
}) {
  const deliveryAvailable = delivery.deliveryEnabled && geocoderConfigured

  return (
    <section className="mx-auto max-w-[1440px] px-4 pt-3 sm:px-6 lg:px-10 lg:pt-5">
      <div className="relative isolate min-h-[440px] overflow-hidden rounded-[1.5rem] bg-primary sm:min-h-[560px] sm:rounded-[1.9rem] lg:min-h-[610px] lg:rounded-[2.2rem]">
        <Image src={banner.imageUrl} alt={banner.imageAlt} fill priority sizes="100vw" className="-z-20 object-cover object-[73%_center] lg:object-[68%_center]" />
        <div className="absolute inset-0 -z-10 bg-[linear-gradient(90deg,rgba(8,24,20,0.9)_0%,rgba(8,24,20,0.67)_43%,rgba(8,24,20,0.12)_100%)]" />
        <div className="absolute inset-0 -z-10 bg-[linear-gradient(0deg,rgba(8,24,20,0.55),transparent_48%)]" />

        <div className="relative flex min-h-[440px] flex-col justify-between gap-6 p-5 text-white sm:min-h-[560px] sm:p-9 lg:min-h-[610px] lg:p-14">
          <div className="flex items-start justify-between gap-2 sm:gap-4">
            <Badge variant="outline" className="h-auto rounded-full border-white/30 bg-white/10 px-3 py-1.5 text-[9px] tracking-[0.17em] text-white backdrop-blur-sm sm:text-[10px]">
              <Leaf data-icon="inline-start" aria-hidden="true" /> {settings.name}{settings.brandSubtitle ? ` · ${settings.brandSubtitle}` : ""}
            </Badge>
            <div className="flex max-w-[45%] flex-col items-end gap-1 sm:max-w-none">
              <span className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-white/20 bg-black/15 px-2 py-1 text-[8px] font-medium text-white/90 backdrop-blur-sm sm:text-[10px]">
                <span className={`size-1.5 shrink-0 rounded-full ${status.isOpen ? "bg-store-accent" : "bg-primary-foreground/55"}`} />
                <Clock3 aria-hidden="true" />
                <span className="truncate">{status.label.replace(" сегодня", "")}</span>
              </span>
              <p className="hidden max-w-[190px] text-right text-xs leading-5 text-white/75 sm:block">{settings.tagline}</p>
            </div>
          </div>

          <div className="my-auto max-w-[610px] py-3 sm:py-8">
            <p className="mb-3 flex items-center gap-2 text-[9px] font-semibold uppercase tracking-[0.22em] text-white/75 sm:mb-4 sm:text-[11px]">
              <Sparkles aria-hidden="true" /> Рис, рыба и внимание к деталям
            </p>
            <h1 className="font-display max-w-[570px] text-[2.6rem] leading-[0.98] font-medium tracking-[-0.045em] sm:text-6xl lg:text-[76px]">{banner.title}</h1>
            <p className="mt-4 max-w-[430px] text-[13px] leading-5 text-white/80 sm:mt-5 sm:text-base sm:leading-7">{banner.description}</p>
            <div className="mt-5 flex flex-wrap items-center gap-2.5 sm:mt-7 sm:gap-3">
              <Link href={banner.href} className={cn(buttonVariants({ variant: "secondary", size: "lg" }), "h-11 rounded-full px-5 text-xs font-semibold shadow-lg shadow-black/10 hover:bg-secondary/90 active:bg-secondary/80 sm:h-12 sm:px-6 sm:text-sm")}>
                {banner.buttonText}<ArrowUpRight data-icon="inline-end" aria-hidden="true" />
              </Link>
              <Link href="/catalog?sort=popular" className="inline-flex min-h-11 items-center gap-2 rounded-full border border-white/25 px-4 text-xs font-medium text-white transition-colors hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white sm:px-5 sm:text-sm">
                Популярное<ArrowDown aria-hidden="true" />
              </Link>
            </div>
          </div>

          <div className="border-t border-white/20 pt-3 sm:pt-4">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-[10px] text-white/75 sm:gap-x-5 sm:text-xs">
              <span className="inline-flex items-center gap-1.5"><UtensilsCrossed aria-hidden="true" />Готовим после заказа</span>
              {delivery.pickupEnabled && <span className="inline-flex items-center gap-1.5"><MapPin aria-hidden="true" />Самовывоз</span>}
              {deliveryAvailable && <span className="inline-flex items-center gap-1.5"><Truck aria-hidden="true" />Доставка от {formatRubles(delivery.deliveryFee)}</span>}
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}

function formatRubles(value: string) {
  const amount = Number(value)
  return Number.isFinite(amount)
    ? new Intl.NumberFormat("ru-RU", { style: "currency", currency: "RUB", maximumFractionDigits: 0 }).format(amount)
    : `${value} ₽`
}
