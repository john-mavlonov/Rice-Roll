// Оптимизированные изображения
import Image from "next/image"
// Ссылки между страницами
import Link from "next/link"
// Иконка стрелки
import { ArrowUpRight } from "lucide-react"
import { cn } from "cn"

// Данные категории для карточки
export type CategoryCardData = {
  id: string
  name: string
  // Slug для фильтра категории на странице /catalog
  slug: string
  description: string | null
  imageUrl: string | null
  sortOrder: number
  isActive: boolean
}

// Карточка категории: фото на фоне, название и настраиваемая стрелка
export type CategoryShape = "rectangle" | "square"

export function CategoryCard({ category, shape, showText, showArrow, hoverAnimation }: { category: CategoryCardData; shape: CategoryShape; showText: boolean; showArrow: boolean; hoverAnimation: boolean }) {
  const motionClasses = hoverAnimation
    ? "transition duration-300 hover:-translate-y-1 hover:shadow-[0_18px_45px_color-mix(in_oklch,var(--store-primary)_10%,transparent)] active:-translate-y-0.5 motion-reduce:transition-none motion-reduce:hover:translate-y-0 motion-reduce:active:translate-y-0"
    : ""

  return (
    <Link href={`/catalog?category=${encodeURIComponent(category.slug)}`} aria-label={!showText ? category.name : undefined} className={cn("home-category-card group relative flex w-full overflow-hidden rounded-[1.4rem] bg-secondary", motionClasses)}>
      {category.imageUrl && <Image src={category.imageUrl} alt="" fill sizes={shape === "square" ? "(max-width: 640px) 72vw, 288px" : "(max-width: 640px) 80vw, 384px"} className={cn("object-cover", hoverAnimation && "transition-transform duration-700 group-hover:scale-105 group-active:scale-[1.02] motion-reduce:transition-none")} />}
      {(showText || showArrow) && <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/15 to-transparent" />}
      {(showText || showArrow) && (
        <div className="relative mt-auto flex w-full items-end justify-between gap-3 p-4 text-white sm:p-5">
          {showText ? (
            <div className="min-w-0">
              <h3 className="font-display text-xl leading-tight sm:text-2xl">{category.name}</h3>
              {category.description && <p className="mt-1 line-clamp-2 max-w-xs text-[11px] leading-4 text-white/75 sm:text-xs">{category.description}</p>}
            </div>
          ) : null}
          {showArrow ? <span className="flex size-8 shrink-0 items-center justify-center rounded-full border border-white/50 transition-colors group-hover:bg-white group-hover:text-foreground"><ArrowUpRight aria-hidden="true" /></span> : null}
        </div>
      )}
    </Link>
  )
}

export type CategoryDisplayMode = "horizontal" | "vertical"

export function CategoryDisplay({ categories, displayMode, gridTemplateRows, gridAutoColumns, shape, showText, showArrow, hoverAnimation }: { categories: CategoryCardData[]; displayMode: CategoryDisplayMode; gridTemplateRows: string; gridAutoColumns: string; shape: CategoryShape; showText: boolean; showArrow: boolean; hoverAnimation: boolean }) {
  const isHorizontal = displayMode === "horizontal"

  return (
    <div
      role="region"
      aria-label="Категории товаров"
      aria-roledescription={isHorizontal ? "карусель" : undefined}
      tabIndex={isHorizontal ? 0 : undefined}
      data-category-shape={shape}
      data-category-display={displayMode}
      className={cn("mt-7 grid min-w-0 gap-3 pb-2", isHorizontal ? "grid-flow-col snap-x snap-mandatory overflow-x-auto overscroll-x-contain focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" : "grid-flow-row grid-cols-2 sm:gap-5 md:grid-cols-3 xl:grid-cols-4")}
      style={isHorizontal ? { gridTemplateRows, gridAutoColumns } : undefined}
    >
      {categories.map((category) => (
        <div key={category.id} className={cn("min-w-0", isHorizontal && "snap-start")}>
          <CategoryCard category={category} shape={shape} showText={showText} showArrow={showArrow} hoverAnimation={hoverAnimation} />
        </div>
      ))}
    </div>
  )
}
