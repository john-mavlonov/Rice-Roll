// Оптимизированные изображения
import Image from "next/image"
// Ссылки между страницами
import Link from "next/link"
// Иконка стрелки
import { ArrowUpRight } from "lucide-react"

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
export type CategoryShape = "rectangle" | "square"

export function CategoryCard({ category, shape }: { category: CategoryCardData; shape: CategoryShape }) {
  return (
    // Вся карточка — ссылка на страницу категории; group нужен для эффектов при наведении
    <Link href={`/catalog/${category.slug}`} className="home-category-card group relative flex w-full overflow-hidden rounded-[1.4rem] bg-secondary">
      {/* Фото категории; при наведении слегка увеличивается */}
      {category.imageUrl && <Image src={category.imageUrl} alt="" fill sizes={shape === "square" ? "(max-width: 640px) 72vw, 288px" : "(max-width: 640px) 80vw, 384px"} className="object-cover transition-transform duration-700 group-hover:scale-105" />}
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
    </Link>
  )
}

export function CategoryCarousel({ categories, rows, shape }: { categories: CategoryCardData[]; rows: number; shape: CategoryShape }) {
  const rowCount = Number.isInteger(rows) ? Math.min(3, Math.max(1, rows)) : 1
  const columnWidth = shape === "square" ? "min(72vw, 18rem)" : "min(80vw, 24rem)"

  return (
    <div
      role="region"
      aria-label="Категории товаров"
      aria-roledescription="карусель"
      tabIndex={0}
      data-category-shape={shape}
      className="mt-7 grid grid-flow-col snap-x snap-mandatory gap-3 overflow-x-auto overscroll-x-contain pb-2 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      style={{ gridTemplateRows: `repeat(${rowCount}, minmax(0, 1fr))`, gridAutoColumns: columnWidth }}
    >
      {categories.map((category) => (
        <div key={category.id} className="min-w-0 snap-start">
          <CategoryCard category={category} shape={shape} />
        </div>
      ))}
    </div>
  )
}
