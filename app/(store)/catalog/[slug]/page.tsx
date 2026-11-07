// Тип метаданных страницы
import type { Metadata } from "next"
// Ссылки между страницами
import Link from "next/link"
// Показ страницы 404
import { notFound } from "next/navigation"
// Сетка карточек товаров
import { ProductGrid } from "@/components/shop/product-grid"
// Уведомление о том, что база не настроена
import { DatabaseNotice } from "@/components/shop/database-notice"
// Загрузка категории вместе с товарами
import { getCategoryBySlug } from "@/lib/storefront"

// Страница всегда строится заново, чтобы меню было актуальным
export const dynamic = "force-dynamic"
// Параметры адреса (промис в Next.js 16)
type RouteParams = Promise<{ slug: string }>

// Заголовок и описание страницы для браузера и поисковиков
export async function generateMetadata({ params }: { params: RouteParams }): Promise<Metadata> {
  // Адрес категории
  const { slug } = await params
  // Загружаем категорию
  const result = await getCategoryBySlug(slug)
  return {
    // Название категории или запасной текст
    title: result.category?.name ?? "Раздел меню",
    // Описание категории или запасной текст
    description: result.category?.description ?? "Блюда из меню.",
  }
}

// Страница одной категории меню
export default async function CategoryPage({ params }: { params: RouteParams }) {
  // Адрес категории
  const { slug } = await params
  // Загружаем категорию и её товары
  const result = await getCategoryBySlug(slug)
  // База работает, но категории нет — показываем 404
  if (result.databaseReady && !result.category) notFound()

  return (
    // Общий контейнер страницы с адаптивными отступами
    <div className="mx-auto max-w-[1440px] px-4 pb-16 pt-8 sm:px-6 sm:pt-12 lg:px-10 lg:pt-16">
      {/* Хлебные крошки: Меню / Название категории */}
      <nav aria-label="Хлебные крошки" className="mb-6 text-xs text-muted-foreground"><Link href="/catalog" className="hover:text-foreground">Меню</Link><span className="px-2">/</span><span>{result.category?.name ?? "Раздел"}</span></nav>
      {/* Если база не готова — подсказка, иначе содержимое */}
      {!result.databaseReady ? <DatabaseNotice /> : (
        <>
          {/* Заголовок категории и описание */}
          <header className="mb-8 max-w-3xl rounded-[1.75rem] border border-border/70 bg-card p-5 shadow-sm sm:p-7">
            <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">КАТЕГОРИЯ</p>
            <h1 className="font-display mt-2 text-4xl font-medium tracking-[-0.04em] sm:text-5xl">{result.category?.name}</h1>
            {result.category?.description && <p className="mt-3 text-sm leading-6 text-muted-foreground">{result.category.description}</p>}
          </header>
          {/* Сетка товаров категории */}
          <ProductGrid products={result.products} />
        </>
      )}
    </div>
  )
}
