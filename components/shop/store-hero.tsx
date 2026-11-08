"use client"

import Image from "next/image"
import { ArrowLeft, ArrowRight, Pause, Play } from "lucide-react"
import { useEffect, useState, type FocusEvent } from "react"
import { DEFAULT_BANNER } from "@/lib/site-config"
import type { PublicBanner } from "@/lib/storefront"

export function StoreHero({ banners }: { banners: PublicBanner[] }) {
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

  return (
    <section
      role="region"
      aria-label="Промо-изображения"
      aria-roledescription="карусель"
      onPointerEnter={() => setIsHovered(true)}
      onPointerLeave={() => setIsHovered(false)}
      onFocusCapture={() => setIsFocused(true)}
      onBlurCapture={(event: FocusEvent<HTMLElement>) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setIsFocused(false)
      }}
      className="mx-auto max-w-[1440px] px-4 pt-3 sm:px-6 lg:px-10 lg:pt-5"
    >
      <div className="relative isolate aspect-[4/5] overflow-hidden rounded-[1.5rem] bg-muted sm:aspect-video sm:rounded-[1.9rem] lg:aspect-[2.35/1] lg:rounded-[2.2rem]">
        <picture className="absolute inset-0">
          {currentBanner.mobileImageUrl && <source media="(max-width: 639px)" srcSet={currentBanner.mobileImageUrl} />}
          {currentBanner.tabletImageUrl && <source media="(min-width: 640px) and (max-width: 1023px)" srcSet={currentBanner.tabletImageUrl} />}
          <Image src={currentBanner.imageUrl} alt="" fill priority={activeIndex === 0} sizes="100vw" className="object-cover" />
        </picture>
        <div
          aria-hidden="true"
          className="absolute inset-0 transition-opacity"
          style={{ backgroundColor: currentBanner.overlayColor, opacity: currentBanner.overlayOpacity / 100 }}
        />
        <span className="sr-only" aria-live={isAutoPlaying ? "off" : "polite"} aria-atomic="true">Изображение {activeIndex + 1} из {slides.length}</span>

        {slides.length > 1 && (
          <div role="group" aria-label="Управление баннерами" className="absolute bottom-4 right-4 z-10 flex items-center gap-2 text-foreground">
            <button type="button" aria-label="Предыдущее изображение" onClick={showPrevious} className="inline-flex size-10 items-center justify-center rounded-full border border-border/70 bg-background/80 shadow-sm backdrop-blur-sm transition hover:bg-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
              <ArrowLeft aria-hidden="true" />
            </button>
            <button type="button" aria-label="Следующее изображение" onClick={showNext} className="inline-flex size-10 items-center justify-center rounded-full border border-border/70 bg-background/80 shadow-sm backdrop-blur-sm transition hover:bg-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
              <ArrowRight aria-hidden="true" />
            </button>
            <button
              type="button"
              aria-label={prefersReducedMotion ? "Автоматическая смена отключена настройкой уменьшения движения" : isPaused ? "Продолжить автоматическую смену" : "Приостановить автоматическую смену"}
              aria-pressed={isPaused}
              disabled={prefersReducedMotion}
              onClick={() => setIsPaused((paused) => !paused)}
              className="inline-flex size-10 items-center justify-center rounded-full border border-border/70 bg-background/80 shadow-sm backdrop-blur-sm transition hover:bg-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isPaused || prefersReducedMotion ? <Play aria-hidden="true" /> : <Pause aria-hidden="true" />}
            </button>
          </div>
        )}
      </div>
    </section>
  )
}
