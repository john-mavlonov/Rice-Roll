// Оптимизированные изображения
import Image from "next/image"
// Ссылки между страницами
import Link from "next/link"
// Иконка стрелки
import { ArrowUpRight } from "lucide-react"
import { HOME_CATEGORY_LAYOUTS, paginateHomeCategoryItems } from "@/lib/home-category-layout"

// Данные категории для карточки
export type CategoryCardData = {
  id: string
  name: string
  // Часть адреса: /catalog/<slug>
  slug: string
  description: string | null
  imageUrl: string | null
  sortOrder: number
  isActive: boolean
}

// Карточка категории: фото на фоне, название и стрелка
export function CategoryCard({ category, preview = false }: { category: CategoryCardData; preview?: boolean }) {
  const cardContent = (
    <>
      {/* Фото категории; при наведении слегка увеличивается */}
      {category.imageUrl && <Image src={category.imageUrl} alt="" fill sizes="(max-width: 639px) 46vw, (max-width: 1023px) 30vw, 23vw" className="object-cover transition-transform duration-700 group-hover:scale-105" />}
      {/* Тёмный градиент снизу, чтобы белый текст читался на любом фото */}
      <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/15 to-transparent" />
      <div className="relative mt-auto flex w-full items-end justify-between gap-3 p-4 text-white sm:p-5">
        <div>
          {/* Название категории */}
          <h3 className="font-display text-xl leading-tight sm:text-2xl">{category.name}</h3>
          {/* Описание не длиннее двух строк */}
          {category.description && <p className="mt-1 line-clamp-2 max-w-xs text-[11px] leading-4 text-white/75 sm:text-xs">{category.description}</p>}
        </div>
        {/* Круглая кнопка-стрелка; при наведении заливается белым */}
        <span className="flex size-8 shrink-0 items-center justify-center rounded-full border border-white/50 transition-colors group-hover:bg-white group-hover:text-foreground"><ArrowUpRight aria-hidden="true" /></span>
      </div>
    </>
  )
  const cardClassName = "home-category-card group relative flex overflow-hidden rounded-[1.4rem] bg-secondary"

  if (preview) return <div className={cardClassName}>{cardContent}</div>
  return <Link href={`/catalog/${category.slug}`} className={cardClassName}>{cardContent}</Link>
}

export type CategoryShape = "rectangle" | "square"

export function CategoryCarousel({ categories, rows, shape }: { categories: CategoryCardData[]; rows: number; shape: CategoryShape }) {
  const rowCount = Number.isInteger(rows) ? Math.min(3, Math.max(1, rows)) : 1

  return (
    <>
      {HOME_CATEGORY_LAYOUTS.map((layout) => (
        <div
          key={layout.key}
          role="region"
          aria-label="Категории товаров"
          aria-roledescription="карусель"
          tabIndex={0}
          data-category-shape={shape}
          className={`home-category-carousel mt-7 w-full gap-3 overflow-x-auto overscroll-x-contain pb-2 snap-x snap-mandatory focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary [scrollbar-width:none] [&::-webkit-scrollbar]:hidden ${layout.visibilityClass}`}
        >
          {paginateHomeCategoryItems(categories, layout.columns, rowCount).map((page, pageIndex) => (
            <div
              key={`${layout.key}-${pageIndex}`}
              className="home-category-page grid w-full shrink-0 snap-start gap-3"
              style={{
                gridTemplateColumns: `repeat(${page.columns}, minmax(0, 1fr))`,
                gridTemplateRows: `repeat(${page.rows}, minmax(0, 1fr))`,
              }}
            >
              {page.items.map((category) => (
                <div key={category.id} className="min-w-0">
                  <CategoryCard category={category} />
                </div>
              ))}
            </div>
          ))}
        </div>
      ))}
    </>
  )
}
