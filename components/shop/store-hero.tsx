"use client"

import Image from "next/image"
import { useTheme } from "next-themes"
import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type UIEvent } from "react"
import { cn } from "@/lib/utils"
import type { PublicBanner } from "@/lib/storefront"

type DragState = {
  pointerId: number
  startX: number
  startScrollLeft: number
}

export function StoreHero({ banners, defaultTheme }: { banners: PublicBanner[]; defaultTheme: string }) {
  const { resolvedTheme } = useTheme()
  const activeTheme = resolvedTheme === "dark" || (!resolvedTheme && defaultTheme === "dark") ? "DARK" : "LIGHT"
  const slides = banners.filter((banner) => banner.theme === "BOTH" || banner.theme === activeTheme)
  const viewportRef = useRef<HTMLDivElement>(null)
  const dragRef = useRef<DragState | null>(null)
  const [currentIndex, setCurrentIndex] = useState(0)
  const activeIndex = slides.length ? Math.min(currentIndex, slides.length - 1) : 0

  useEffect(() => {
    const viewport = viewportRef.current
    if (!viewport) return
    viewport.scrollTo({ left: 0, behavior: "auto" })
    setCurrentIndex(0)
  }, [activeTheme])

  if (!slides.length) return null

  const goToSlide = (index: number) => {
    const viewport = viewportRef.current
    if (!viewport) return
    const behavior = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth"
    viewport.scrollTo({ left: index * viewport.clientWidth, behavior })
  }

  const handleScroll = (event: UIEvent<HTMLDivElement>) => {
    const viewport = event.currentTarget
    const nextIndex = Math.max(0, Math.min(slides.length - 1, Math.round(viewport.scrollLeft / viewport.clientWidth)))
    setCurrentIndex((current) => current === nextIndex ? current : nextIndex)
  }

  const handlePointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerType !== "mouse" || event.button !== 0 || slides.length < 2) return
    dragRef.current = { pointerId: event.pointerId, startX: event.clientX, startScrollLeft: event.currentTarget.scrollLeft }
    event.currentTarget.setPointerCapture(event.pointerId)
  }

  const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current
    if (!drag || drag.pointerId !== event.pointerId) return
    event.currentTarget.scrollLeft = drag.startScrollLeft - (event.clientX - drag.startX)
  }

  const handlePointerEnd = (event: PointerEvent<HTMLDivElement>) => {
    if (dragRef.current?.pointerId !== event.pointerId) return
    dragRef.current = null
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId)
  }

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "ArrowRight") {
      event.preventDefault()
      goToSlide((activeIndex + 1) % slides.length)
    } else if (event.key === "ArrowLeft") {
      event.preventDefault()
      goToSlide((activeIndex - 1 + slides.length) % slides.length)
    }
  }

  return (
    <section role="region" aria-label="Промо-баннеры" aria-roledescription="карусель" className="mx-auto max-w-[1440px] px-4 pt-3 sm:px-6 lg:px-10 lg:pt-5">
      <div
        ref={viewportRef}
        role="group"
        aria-label="Проведите пальцем, прокрутите или перетащите мышью для просмотра баннеров"
        tabIndex={slides.length > 1 ? 0 : undefined}
        onScroll={handleScroll}
        onKeyDown={handleKeyDown}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerEnd}
        onPointerCancel={handlePointerEnd}
        className="relative flex aspect-[4/5] snap-x snap-mandatory overflow-x-auto overflow-y-hidden rounded-[1.5rem] bg-muted cursor-grab outline-none active:cursor-grabbing focus-visible:ring-2 focus-visible:ring-ring [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:aspect-video sm:rounded-[1.9rem] lg:aspect-[2.35/1] lg:rounded-[2.2rem]"
        style={{ scrollbarWidth: "none" }}
      >
        {slides.map((banner, index) => (
          <div key={banner.id} role="group" aria-roledescription="слайд" aria-label={`Баннер ${index + 1} из ${slides.length}`} aria-hidden={index !== activeIndex} className="relative isolate h-full min-w-full shrink-0 snap-start select-none">
            <picture className="pointer-events-none absolute inset-0">
              {banner.mobileImageUrl && <source media="(max-width: 639px)" srcSet={banner.mobileImageUrl} />}
              {banner.tabletImageUrl && <source media="(min-width: 640px) and (max-width: 1023px)" srcSet={banner.tabletImageUrl} />}
              <Image src={banner.imageUrl} alt="" fill priority={index === 0} sizes="100vw" draggable={false} className="pointer-events-none object-cover" />
            </picture>
            <div aria-hidden="true" className="pointer-events-none absolute inset-0" style={{ backgroundColor: banner.overlayColor, opacity: banner.overlayOpacity / 100 }} />
          </div>
        ))}
      </div>

      {slides.length > 1 && (
        <ol aria-hidden="true" className="mt-4 flex items-center justify-center gap-2">
          {slides.map((banner, index) => (
            <li key={banner.id}>
              <span className={cn("block h-2 rounded-full transition-[width,background-color] duration-300", index === activeIndex ? "w-6 bg-primary" : "w-2 bg-foreground/20")} />
            </li>
          ))}
        </ol>
      )}
      <span className="sr-only" aria-live="polite" aria-atomic="true">Баннер {activeIndex + 1} из {slides.length}</span>
    </section>
  )
}
