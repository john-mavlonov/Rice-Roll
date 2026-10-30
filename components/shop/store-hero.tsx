import Image from "next/image"
import Link from "next/link"
import { ArrowDown, ArrowUpRight, Leaf, MapPin, Sparkles } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import type { PublicBanner, PublicDeliverySettings, PublicStoreSettings } from "@/lib/storefront"
import type { RestaurantStatus } from "@/lib/schedule"

export function StoreHero({
  banner,
  settings,
  delivery,
  status,
}: {
  banner: PublicBanner
  settings: PublicStoreSettings
  delivery: PublicDeliverySettings
  status: RestaurantStatus
}) {
  return (
    <section className="mx-auto max-w-[1440px] px-4 pt-4 sm:px-6 lg:px-10 lg:pt-6">
      <div className="relative isolate min-h-[540px] overflow-hidden rounded-[1.8rem] bg-[#1c3029] sm:min-h-[590px] lg:min-h-[650px] lg:rounded-[2.2rem]">
        <Image src={banner.imageUrl} alt={banner.imageAlt} fill priority sizes="100vw" className="-z-20 object-cover object-[62%_center]" />
        <div className="absolute inset-0 -z-10 bg-[linear-gradient(90deg,rgba(10,27,23,0.84)_0%,rgba(10,27,23,0.58)_42%,rgba(10,27,23,0.04)_100%)]" />
        <div className="absolute inset-0 -z-10 bg-[linear-gradient(0deg,rgba(10,27,23,0.35),transparent_40%)]" />

        <div className="flex min-h-[540px] flex-col justify-between px-6 py-7 sm:min-h-[590px] sm:px-10 sm:py-9 lg:min-h-[650px] lg:px-16 lg:py-12">
          <div className="flex items-start justify-between gap-5">
            <Badge variant="outline" className="h-auto rounded-full border-white/35 bg-white/10 px-3 py-1.5 text-[10px] tracking-[0.17em] text-white backdrop-blur-sm">
              <Leaf data-icon="inline-start" aria-hidden="true" /> СУШИ-БАР · {settings.name}
            </Badge>
            <div className="hidden max-w-[180px] text-right text-[11px] leading-5 text-white/80 sm:block">
              <p>{settings.tagline}</p>
            </div>
          </div>

          <div className="max-w-[620px] pb-5 pt-14 text-white sm:pb-8 sm:pt-16">
            <p className="mb-4 flex items-center gap-2 text-[10px] font-medium uppercase tracking-[0.24em] text-white/75 sm:text-xs">
              <Sparkles aria-hidden="true" /> Рис, рыба и внимание к деталям
            </p>
            <h1 className="font-display max-w-[600px] text-5xl leading-[0.97] font-medium tracking-[-0.045em] sm:text-6xl lg:text-[76px]">{banner.title}</h1>
            <p className="mt-5 max-w-[440px] text-sm leading-6 text-white/80 sm:mt-6 sm:text-base sm:leading-7">{banner.description}</p>
            <div className="mt-7 flex flex-wrap items-center gap-3 sm:mt-8">
              <Button nativeButton={false} render={<Link href={banner.href} />} className="h-12 rounded-full bg-store-secondary px-6 text-sm text-store-primary hover:bg-store-secondary/90">
                {banner.buttonText}<ArrowUpRight data-icon="inline-end" aria-hidden="true" />
              </Button>
              <span className="flex items-center gap-2 rounded-full border border-white/20 bg-black/15 px-4 py-3 text-xs text-white/90 backdrop-blur-sm">
                <span className={`size-2 rounded-full ${status.isOpen ? "bg-emerald-300" : "bg-amber-300"}`} />
                {status.isOpen ? status.label : status.label}
              </span>
            </div>
          </div>

          <div className="flex items-end justify-between gap-5 text-[10px] uppercase tracking-[0.16em] text-white/65 sm:text-[11px]">
            <div className="flex items-center gap-2">
              <MapPin aria-hidden="true" />
              <span>{delivery.restaurantAddress || "Доставка и самовывоз"}</span>
            </div>
            <a href="#menu" className="hidden items-center gap-2 transition-colors hover:text-white sm:flex">Листать меню <ArrowDown aria-hidden="true" /></a>
          </div>
        </div>
      </div>
    </section>
  )
}
