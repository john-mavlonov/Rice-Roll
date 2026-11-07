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
export function CategoryCard({ category }: { category: CategoryCardData }) {
  return (
    // Вся карточка — ссылка на страницу категории; group нужен для эффектов при наведении
    <Link href={`/catalog/${category.slug}`} className="group relative flex min-h-[180px] overflow-hidden rounded-[1.4rem] bg-secondary sm:min-h-[220px]">
      {/* Фото категории; при наведении слегка увеличивается */}
      {category.imageUrl && <Image src={category.imageUrl} alt="" fill sizes="(max-width: 640px) 46vw, 25vw" className="object-cover transition-transform duration-700 group-hover:scale-105" />}
      {/* Цвет затемнения и контрастный текст задаются в палитре темы */}
      <div className="absolute inset-0" style={{ backgroundImage: "linear-gradient(to top, color-mix(in srgb, var(--hero-overlay) 70%, transparent), color-mix(in srgb, var(--hero-overlay) 15%, transparent), transparent)" }} />
      <div className="relative mt-auto flex w-full items-end justify-between gap-3 p-4 text-hero-foreground sm:p-5">
        <div>
          {/* Название категории */}
          <h3 className="font-display text-xl leading-tight sm:text-2xl">{category.name}</h3>
          {/* Описание не длиннее двух строк */}
          {category.description && <p className="mt-1 line-clamp-2 max-w-xs text-[11px] leading-4 text-hero-foreground/75 sm:text-xs">{category.description}</p>}
        </div>
        {/* Круглая кнопка-стрелка; при наведении заливается белым */}
        <span className="flex size-8 shrink-0 items-center justify-center rounded-full border border-hero-foreground/50 transition-colors group-hover:bg-hero-foreground group-hover:text-hero-overlay"><ArrowUpRight aria-hidden="true" /></span>
      </div>
    </Link>
  )
}
