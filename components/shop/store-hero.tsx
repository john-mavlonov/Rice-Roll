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
      className="mx-auto max-w-[1440px] px-4 pt-3 sm:px-6 lg:px-10 lg:pt-5"
    >
      <div className="relative isolate min-h-[440px] overflow-hidden rounded-[1.5rem] bg-primary sm:min-h-[560px] sm:rounded-[1.9rem] lg:min-h-[610px] lg:rounded-[2.2rem]">
        {/* Фоновое фото баннера; priority — загрузка в первую очередь */}
        <Image src={currentBanner.imageUrl} alt={currentBanner.imageAlt} fill priority sizes="100vw" className="-z-20 object-cover object-[73%_center] lg:object-[68%_center]" />
        {/* Затемнение фотографии и его оттенок настраиваются в палитре темы */}
        <div className="absolute inset-0 -z-10" style={{ backgroundImage: "linear-gradient(90deg, color-mix(in srgb, var(--hero-overlay) 90%, transparent) 0%, color-mix(in srgb, var(--hero-overlay) 67%, transparent) 43%, color-mix(in srgb, var(--hero-overlay) 12%, transparent) 100%)" }} />
        <div className="absolute inset-0 -z-10" style={{ backgroundImage: "linear-gradient(0deg, color-mix(in srgb, var(--hero-overlay) 55%, transparent), transparent 48%)" }} />

        <div
          role="group"
          aria-roledescription="слайд"
          aria-label={`Слайд ${activeIndex + 1} из ${slides.length}`}
          aria-live={isAutoPlaying ? "off" : "polite"}
          className="relative flex min-h-[440px] flex-col justify-between gap-6 p-5 text-hero-foreground sm:min-h-[560px] sm:p-9 lg:min-h-[610px] lg:p-14"
        >
          {/* Верхняя строка: название бренда и статус работы */}
          <div className="flex items-start justify-between gap-2 sm:gap-4">
            <Badge variant="outline" className="h-auto rounded-full border-hero-foreground/30 bg-hero-foreground/10 px-3 py-1.5 text-[9px] tracking-[0.17em] text-hero-foreground backdrop-blur-sm sm:text-[10px]">
              <Leaf data-icon="inline-start" aria-hidden="true" /> {settings.name}{settings.brandSubtitle ? ` · ${settings.brandSubtitle}` : ""}
            </Badge>
            <div className="flex max-w-[45%] flex-col items-end gap-1 sm:max-w-none">
              <span className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-hero-foreground/20 bg-hero-overlay/15 px-2 py-1 text-[8px] font-medium text-hero-foreground/90 backdrop-blur-sm sm:text-[10px]">
                {/* Точка: акцентная, если открыто, иначе приглушённая */}
                <span className={`size-1.5 shrink-0 rounded-full ${status.isOpen ? "bg-store-accent" : "bg-primary-foreground/55"}`} />
                <Clock3 aria-hidden="true" />
                <span className="truncate">{status.label.replace(" сегодня", "")}</span>
              </span>
              {/* Слоган виден только на экранах шире телефона */}
              <p className="hidden max-w-[190px] text-right text-xs leading-5 text-hero-foreground/75 sm:block">{settings.tagline}</p>
            </div>
          </div>

          {/* Центральная часть: заголовок, описание и кнопки */}
          <div className="my-auto max-w-[610px] py-3 sm:py-8">
            <p className="mb-3 flex items-center gap-2 text-[9px] font-semibold uppercase tracking-[0.22em] text-hero-foreground/75 sm:mb-4 sm:text-[11px]">
              <Sparkles aria-hidden="true" /> Рис, рыба и внимание к деталям
            </p>
            <h1 className="font-display max-w-[570px] text-[2.6rem] leading-[0.98] font-medium tracking-[-0.045em] sm:text-6xl lg:text-[76px]">{currentBanner.title}</h1>
            <p className="mt-4 max-w-[430px] text-[13px] leading-5 text-hero-foreground/80 sm:mt-5 sm:text-base sm:leading-7">{currentBanner.description}</p>
            <div className="mt-5 flex flex-wrap items-center gap-2.5 sm:mt-7 sm:gap-3">
              {/* Главная кнопка баннера в цвете акцента; адрес и текст задаются в админке */}
              <Link href={currentBanner.href} className={cn(buttonVariants({ size: "lg" }), "h-11 rounded-full border-transparent bg-store-accent px-5 text-xs font-semibold text-accent-foreground shadow-lg shadow-hero-overlay/10 hover:bg-store-accent/90 active:bg-store-accent/80 sm:h-12 sm:px-6 sm:text-sm")}>
                {currentBanner.buttonText}<ArrowUpRight data-icon="inline-end" aria-hidden="true" />
              </Link>
              {/* Вторая кнопка: популярные блюда */}
              <Link href="/catalog?sort=popular" className="inline-flex min-h-11 items-center gap-2 rounded-full border border-hero-foreground/25 px-4 text-xs font-medium text-hero-foreground transition-colors hover:bg-hero-foreground/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hero-foreground sm:px-5 sm:text-sm">
                Популярное<ArrowDown aria-hidden="true" />
              </Link>
            </div>
          </div>

          {/* Нижняя полоса преимуществ и управление слайдами */}
          <div className="border-t border-hero-foreground/20 pt-3 sm:pt-4">
            <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-[10px] text-hero-foreground/75 sm:gap-x-5 sm:text-xs">
                <span className="inline-flex items-center gap-1.5"><UtensilsCrossed aria-hidden="true" />Готовим после заказа</span>
                {/* Самовывоз и доставка показываются только если они доступны */}
                {delivery.pickupEnabled && <span className="inline-flex items-center gap-1.5"><MapPin aria-hidden="true" />Самовывоз</span>}
                {deliveryAvailable && <span className="inline-flex items-center gap-1.5"><Truck aria-hidden="true" />Бесплатная доставка в радиусе {Number(delivery.radiusKm)} км</span>}
              </div>
              {slides.length > 1 && (
                <div role="group" aria-label="Управление баннерами" className="flex items-center gap-1.5 text-hero-foreground">
                  <button type="button" aria-label="Предыдущий баннер" onClick={showPrevious} className="inline-flex size-8 items-center justify-center rounded-full border border-hero-foreground/25 bg-hero-overlay/15 transition-colors hover:bg-hero-foreground/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hero-foreground">
                    <ArrowLeft className="size-4" aria-hidden="true" />
                  </button>
                  <span aria-live={isAutoPlaying ? "off" : "polite"} aria-atomic="true" className="min-w-10 text-center text-[10px] font-medium tabular-nums">
                    {activeIndex + 1} / {slides.length}
                  </span>
                  <button type="button" aria-label="Следующий баннер" onClick={showNext} className="inline-flex size-8 items-center justify-center rounded-full border border-hero-foreground/25 bg-hero-overlay/15 transition-colors hover:bg-hero-foreground/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hero-foreground">
                    <ArrowRight className="size-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    aria-label={prefersReducedMotion ? "Автоматическая смена отключена настройкой уменьшения движения" : isPaused ? "Продолжить автоматическую смену" : "Приостановить автоматическую смену"}
                    aria-pressed={isPaused}
                    disabled={prefersReducedMotion}
                    onClick={() => setIsPaused((paused) => !paused)}
                    className="inline-flex size-8 items-center justify-center rounded-full border border-hero-foreground/25 bg-hero-overlay/15 transition-colors hover:bg-hero-foreground/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hero-foreground disabled:cursor-not-allowed disabled:opacity-50"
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
