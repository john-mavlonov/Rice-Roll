"use client"

// Оптимизированные изображения
import Image from "next/image"
// Ссылки между страницами
import Link from "next/link"
// Иконки блока
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUpRight, Clock3, Leaf, MapPin, Pause, Play, Sparkles, Truck, UtensilsCrossed } from "lucide-react"
// Значок-метка
import { Badge } from "@/components/ui/badge"
// Стили кнопки для применения к ссылке
import { buttonVariants } from "@/components/ui/button"
// Функция объединения CSS-классов
import { cn } from "cn"
// Тип статуса «открыто/закрыто»
import type { RestaurantStatus } from "@/lib/schedule"
import { useEffect, useState, type FocusEvent } from "react"
// Баннер по умолчанию
import { DEFAULT_BANNER } from "@/lib/site-config"
// Типы данных витрины
import type { PublicBanner, PublicDeliverySettings, PublicStoreSettings } from "@/lib/storefront"

// Главный экран сайта: фоновое фото баннера, заголовок, кнопки и плашки преимуществ
export function StoreHero({
  banners,
  settings,
  delivery,
  status,
  geocoderConfigured,
}: {
  banners: PublicBanner[]
  settings: PublicStoreSettings
  delivery: PublicDeliverySettings
  status: RestaurantStatus
  geocoderConfigured: boolean
}) {
  const slides = banners.length ? banners : [DEFAULT_BANNER]
  const [currentIndex, setCurrentIndex] = useState(0)
  const [isPaused, setIsPaused] = useState(false)
  const [isHovered, setIsHovered] = useState(false)
  const [isFocused, setIsFocused] = useState(false)
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false)
  const [isPageVisible, setIsPageVisible] = useState(true)
  const activeIndex = currentIndex % slides.length
  const currentBanner = slides[activeIndex]
  const isAutoPlaying = slides.length > 1 && !isPaused && !isHovered && !isFocused && !prefersReducedMotion && isPageVisible

  useEffect(() => {
    const mediaQuery = window.matchMedia("(prefers-reduced-motion: reduce)")
    const updatePreference = () => setPrefersReducedMotion(mediaQuery.matches)
    updatePreference()
    mediaQuery.addEventListener("change", updatePreference)
    return () => mediaQuery.removeEventListener("change", updatePreference)
  }, [])

  useEffect(() => {
    const updateVisibility = () => setIsPageVisible(!document.hidden)
    document.addEventListener("visibilitychange", updateVisibility)
    updateVisibility()
    return () => document.removeEventListener("visibilitychange", updateVisibility)
  }, [])

  useEffect(() => {
    if (!isAutoPlaying) return
    const timer = window.setInterval(() => {
      setCurrentIndex((index) => (index + 1) % slides.length)
    }, 6000)
    return () => window.clearInterval(timer)
  }, [isAutoPlaying, slides.length])

  const showPrevious = () => setCurrentIndex((index) => (index - 1 + slides.length) % slides.length)
  const showNext = () => setCurrentIndex((index) => (index + 1) % slides.length)

  // Доставка показывается как доступная, только если она включена и настроен геокодер
  const deliveryAvailable = delivery.deliveryEnabled && geocoderConfigured

  return (
    <section
      role="region"
      aria-label="Баннеры главной страницы"
      aria-roledescription="карусель"
      onPointerEnter={() => setIsHovered(true)}
      onPointerLeave={() => setIsHovered(false)}
      onFocusCapture={() => setIsFocused(true)}
      onBlurCapture={(event: FocusEvent<HTMLElement>) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setIsFocused(false)
      }}
      className="mx-auto max-w-[1440px] px-4 pt-4 sm:px-6 lg:px-10 lg:pt-6"
    >
      <div className="overflow-hidden rounded-[1.75rem] border border-border/70 bg-card shadow-sm sm:rounded-[2.25rem]">
        <div className="grid lg:grid-cols-[0.95fr_1.05fr]">
          <div className="relative order-1 min-h-[160px] bg-muted sm:min-h-[320px] lg:order-2 lg:min-h-[560px]">
            <Image src={currentBanner.imageUrl} alt={currentBanner.imageAlt} fill priority sizes="(max-width: 640px) 100vw, (max-width: 1024px) 100vw, 52vw" className="object-cover" />
            {settings.address && (
              <div className="absolute bottom-4 left-4 inline-flex max-w-[calc(100%-2rem)] items-center gap-2 rounded-2xl border border-border/70 bg-background/90 px-3 py-2 text-xs text-foreground shadow-sm backdrop-blur sm:bottom-6 sm:left-6">
                <MapPin className="size-4 shrink-0 text-foreground" aria-hidden="true" />
                <span className="truncate">{settings.address}</span>
              </div>
            )}
          </div>

          <div
            role="group"
            aria-roledescription="слайд"
            aria-label={`Слайд ${activeIndex + 1} из ${slides.length}`}
            aria-live={isAutoPlaying ? "off" : "polite"}
            className="order-2 flex flex-col justify-between gap-5 p-4 sm:gap-8 sm:p-8 lg:order-1 lg:p-11 xl:p-14"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Badge variant="outline" className="h-auto rounded-full border-border bg-muted px-2.5 py-1.5 text-[10px] font-semibold tracking-wide text-foreground sm:px-3">
                <Leaf data-icon="inline-start" aria-hidden="true" /> {settings.name}<span className="hidden sm:inline">{settings.brandSubtitle ? ` · ${settings.brandSubtitle}` : ""}</span>
              </Badge>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-muted px-2.5 py-1.5 text-[11px] font-medium text-muted-foreground sm:gap-2 sm:px-3 sm:text-xs">
                <span className={`size-2 rounded-full ${status.isOpen ? "bg-store-accent" : "bg-muted-foreground/50"}`} />
                <Clock3 aria-hidden="true" />
                <span>{status.label.replace(" сегодня", "")}</span>
              </span>
            </div>

            <div className="my-auto py-1 sm:py-3">
              <p className="mb-3 flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.18em] text-muted-foreground sm:mb-4 sm:text-xs">
                <Sparkles aria-hidden="true" /> Рис, рыба и внимание к деталям
              </p>
              <h1 className="font-display max-w-[570px] text-balance text-3xl leading-[1.04] font-bold tracking-[-0.055em] sm:text-5xl lg:text-[3.7rem]">{currentBanner.title}</h1>
              <p className="mt-4 max-w-[430px] text-sm leading-6 text-muted-foreground sm:mt-5 sm:text-base sm:leading-7">{currentBanner.description}</p>
              <div className="mt-6 flex flex-wrap items-center gap-2.5 sm:mt-7 sm:gap-3">
                <Link href={currentBanner.href} className={cn(buttonVariants({ size: "lg" }), "h-11 rounded-2xl border-transparent bg-store-accent px-5 text-xs font-semibold text-accent-foreground shadow-sm hover:bg-store-accent/90 active:bg-store-accent/80 sm:h-12 sm:px-6 sm:text-sm")}>
                  {currentBanner.buttonText}<ArrowUpRight data-icon="inline-end" aria-hidden="true" />
                </Link>
                <Link href="/catalog?sort=popular" className="inline-flex min-h-11 items-center gap-2 rounded-2xl border border-border bg-background px-4 text-xs font-semibold text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:px-5 sm:text-sm">
                  Популярное<ArrowDown aria-hidden="true" />
                </Link>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4 border-t border-border/70 pt-4">
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-[10px] text-muted-foreground sm:text-xs">
                <span className="inline-flex items-center gap-1.5"><UtensilsCrossed aria-hidden="true" />Готовим после заказа</span>
                {delivery.pickupEnabled && <span className="inline-flex items-center gap-1.5"><MapPin aria-hidden="true" />Самовывоз</span>}
                {deliveryAvailable && <span className="inline-flex items-center gap-1.5"><Truck aria-hidden="true" />Доставка в радиусе {Number(delivery.radiusKm)} км</span>}
              </div>
              {slides.length > 1 && (
                <div role="group" aria-label="Управление баннерами" className="flex items-center gap-1 rounded-full border border-border bg-muted p-1 text-foreground">
                  <button type="button" aria-label="Предыдущий баннер" onClick={showPrevious} className="inline-flex size-8 items-center justify-center rounded-full transition-colors hover:bg-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                    <ArrowLeft className="size-4" aria-hidden="true" />
                  </button>
                  <span aria-live={isAutoPlaying ? "off" : "polite"} aria-atomic="true" className="min-w-10 text-center text-[10px] font-semibold tabular-nums">{activeIndex + 1} / {slides.length}</span>
                  <button type="button" aria-label="Следующий баннер" onClick={showNext} className="inline-flex size-8 items-center justify-center rounded-full transition-colors hover:bg-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                    <ArrowRight className="size-4" aria-hidden="true" />
                  </button>
                  <button type="button" aria-label={prefersReducedMotion ? "Автоматическая смена отключена настройкой уменьшения движения" : isPaused ? "Продолжить автоматическую смену" : "Приостановить автоматическую смену"} aria-pressed={isPaused} disabled={prefersReducedMotion} onClick={() => setIsPaused((paused) => !paused)} className="inline-flex size-8 items-center justify-center rounded-full transition-colors hover:bg-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50">
                    {isPaused || prefersReducedMotion ? <Play className="size-3.5" aria-hidden="true" /> : <Pause className="size-3.5" aria-hidden="true" />}
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
