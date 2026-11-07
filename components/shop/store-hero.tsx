"use client"

// Ссылки между страницами
import Link from "next/link"
// Точные контурные иконки из набора Lucide
import { ArrowLeft, ArrowRight, Heart, Motorbike, Pause, Play, Shrimp } from "lucide-react"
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

const SUSHI_HERO_IMAGE = "https://hebbkx1anhila5yf.public.blob.vercel-storage.com/file_00000000720481f4a96c8d629f2b1411-u1sA6h1lg0pTIGLzawl1iLRsJyEkKJ.png"

// Главный экран сайта: бренд, редактируемый текст и преимущества на фоне фотографии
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
  const deliveryAvailable = delivery.deliveryEnabled && geocoderConfigured
  const deliveryCaption = deliveryAvailable ? "Быстрая доставка" : delivery.pickupEnabled ? "Удобный самовывоз" : status.label
  const featureItems = [
    { icon: Shrimp, text: currentBanner.title },
    { icon: Heart, text: settings.aboutTitle },
    { icon: Motorbike, text: deliveryCaption },
  ]

  return (
    <section
      role="region"
      aria-label={`${settings.name}: ${currentBanner.title}`}
      aria-roledescription="карусель"
      onPointerEnter={() => setIsHovered(true)}
      onPointerLeave={() => setIsHovered(false)}
      onFocusCapture={() => setIsFocused(true)}
      onBlurCapture={(event: FocusEvent<HTMLElement>) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setIsFocused(false)
      }}
      className="w-full"
    >
      <div className="storefront-hero relative isolate min-h-[660px] overflow-hidden bg-store-primary sm:min-h-[760px] lg:min-h-[820px]">
        <div
          role="img"
          aria-label={currentBanner.imageAlt}
          className="storefront-hero-image absolute inset-0"
          style={{ backgroundImage: `url("${SUSHI_HERO_IMAGE}")` }}
        />
        <div
          aria-hidden="true"
          className="absolute inset-0"
          style={{
            backgroundImage: "linear-gradient(145deg, color-mix(in srgb, var(--store-accent) 18%, var(--hero-depth)) 0%, var(--hero-depth) 38%, color-mix(in srgb, var(--hero-depth) 78%, transparent) 52%, transparent 72%), linear-gradient(90deg, color-mix(in srgb, var(--hero-depth) 34%, transparent) 0%, transparent 82%), linear-gradient(0deg, color-mix(in srgb, var(--hero-depth) 72%, transparent) 0%, transparent 40%)",
          }}
        />

        <div
          role="group"
          aria-roledescription="слайд"
          aria-label={`Слайд ${activeIndex + 1} из ${slides.length}`}
          aria-live={isAutoPlaying ? "off" : "polite"}
          className="relative mx-auto flex min-h-[660px] w-full max-w-[1440px] flex-col gap-8 px-5 py-8 text-[color:var(--hero-copy)] sm:min-h-[760px] sm:gap-10 sm:px-10 sm:py-12 lg:min-h-[820px] lg:px-16 lg:py-14"
        >
          <div className="max-w-3xl">
            {settings.brandSubtitle && <p className="text-sm font-semibold uppercase tracking-[0.24em] text-store-accent">{settings.brandSubtitle}</p>}
            <h1 className="mt-3 text-balance font-sans text-5xl leading-[0.94] font-extrabold tracking-[-0.065em] sm:text-7xl lg:text-8xl">{settings.name}</h1>
            <div className="mt-4 flex max-w-2xl items-end gap-3 sm:mt-5">
              {settings.tagline && <p className="text-pretty font-sans text-lg leading-tight font-semibold text-store-accent sm:text-2xl">{settings.tagline}</p>}
              <Heart className="mb-0.5 size-9 shrink-0 text-store-accent sm:size-12" aria-hidden="true" />
            </div>
            {currentBanner.description && <p className="mt-4 max-w-xl text-pretty text-sm leading-relaxed text-[color:var(--hero-copy)]/80 sm:mt-5 sm:text-base">{currentBanner.description}</p>}
          </div>

          <div className="flex flex-col gap-6 sm:gap-7">
            <div aria-label="Преимущества магазина" className="grid max-w-[620px] grid-cols-1 divide-y divide-store-accent/65 border-t border-store-accent/65 pt-2 sm:grid-cols-3 sm:divide-x sm:divide-y-0 sm:pt-6">
              {featureItems.map(({ icon: Icon, text }, index) => (
                <div key={`${index}-${text}`} className="flex min-w-0 items-center gap-4 py-3 text-left sm:flex-col sm:items-center sm:gap-3 sm:px-5 sm:py-0 sm:text-center">
                  <Icon className="size-8 text-store-accent sm:size-10" aria-hidden="true" />
                  <p className="text-pretty text-sm leading-relaxed font-semibold tracking-[0.04em] uppercase sm:max-w-[16ch] sm:leading-snug">{text}</p>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <Link href={currentBanner.href} className={cn(buttonVariants({ size: "lg" }), "h-11 rounded-full border-transparent bg-store-accent px-5 text-sm font-semibold text-accent-foreground shadow-lg shadow-store-primary/25 hover:bg-store-accent/90 active:bg-store-accent/80 sm:h-12 sm:px-6 sm:text-base")}>
                {currentBanner.buttonText}<ArrowRight data-icon="inline-end" aria-hidden="true" />
              </Link>
              {slides.length > 1 && (
                <div role="group" aria-label="Управление баннерами" className="flex items-center gap-1.5 text-[color:var(--hero-copy)]">
                  <button type="button" aria-label="Предыдущий баннер" onClick={showPrevious} className="inline-flex size-9 items-center justify-center rounded-full border border-[color:var(--hero-copy)]/30 bg-store-primary/20 transition-colors hover:bg-store-primary/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-store-accent">
                    <ArrowLeft className="size-4" aria-hidden="true" />
                  </button>
                  <span aria-live={isAutoPlaying ? "off" : "polite"} aria-atomic="true" className="min-w-10 text-center text-sm font-medium tabular-nums">{activeIndex + 1} / {slides.length}</span>
                  <button type="button" aria-label="Следующий баннер" onClick={showNext} className="inline-flex size-9 items-center justify-center rounded-full border border-[color:var(--hero-copy)]/30 bg-store-primary/20 transition-colors hover:bg-store-primary/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-store-accent">
                    <ArrowRight className="size-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    aria-label={prefersReducedMotion ? "Автоматическая смена отключена настройкой уменьшения движения" : isPaused ? "Продолжить автоматическую смену" : "Приостановить автоматическую смену"}
                    aria-pressed={isPaused}
                    disabled={prefersReducedMotion}
                    onClick={() => setIsPaused((paused) => !paused)}
                    className="inline-flex size-9 items-center justify-center rounded-full border border-[color:var(--hero-copy)]/30 bg-store-primary/20 transition-colors hover:bg-store-primary/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-store-accent disabled:cursor-not-allowed disabled:opacity-50"
                  >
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
