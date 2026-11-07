// Тип метаданных страницы
import type { Metadata } from "next"
// Ссылки между страницами
import Link from "next/link"
// Иконки поиска и сортировки
import { Search, SlidersHorizontal } from "lucide-react"
// Сетка карточек товаров
import { ProductGrid } from "@/components/shop/product-grid"
// Уведомление о том, что база не настроена
import { DatabaseNotice } from "@/components/shop/database-notice"
// Поле ввода
import { Input } from "@/components/ui/input"
// Кнопка
import { Button } from "@/components/ui/button"
// Загрузка каталога и настроек
import { getCatalog, getStoreContext } from "@/lib/storefront"

// Страница всегда строится заново
export const dynamic = "force-dynamic"
// Заголовок и описание для браузера и поисковиков
export async function generateMetadata(): Promise<Metadata> {
  const { settings } = await getStoreContext()
  return {
    title: "Меню",
    description: `${settings.name}: фирменные роллы, сеты и нигири для доставки или самовывоза.`,
  }
}

// Параметры адреса: поиск, категория, страница, сортировка
type CatalogSearchParams = Promise<{ q?: string; category?: string; page?: string; sort?: string }>

// Страница каталога (всё меню)
export default async function CatalogPage({ searchParams }: { searchParams: CatalogSearchParams }) {
  // Читаем параметры адреса
  const params = await searchParams
  // Поисковый запрос без лишних пробелов
  const query = params.q?.trim() ?? ""
  // Выбранная категория
  const categorySlug = params.category ?? ""
  // Номер страницы (минимум 1)
  const page = Math.max(1, Number.parseInt(params.page ?? "1", 10) || 1)
  // Выбранная сортировка
  const sort = params.sort ?? ""
  // Загружаем 12 товаров на страницу
  const [catalog, context] = await Promise.all([
    getCatalog({ categorySlug, query, page, pageSize: 12, sort }),
    getStoreContext(),
  ])
  // Сколько всего страниц
  const pageCount = Math.max(1, Math.ceil(catalog.total / catalog.pageSize))

  return (
    // Общий контейнер страницы
    <div className="mx-auto max-w-[1440px] px-4 pb-16 pt-8 sm:px-6 sm:pt-12 lg:px-10 lg:pt-16">
      {/* Шапка: заголовок и форма поиска */}
      <header className="flex flex-col gap-6 rounded-[1.75rem] border border-border/70 bg-card p-5 shadow-sm sm:p-7 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">МЕНЮ {context.settings.name}</p>
          <h1 className="font-display mt-2 text-4xl leading-tight font-medium tracking-[-0.04em] sm:text-5xl">Выбирайте по настроению</h1>
          <p className="mt-3 max-w-xl text-sm leading-6 text-muted-foreground">Фирменные роллы, сеты и суши — каждый заказ собираем перед отправкой.</p>
        </div>
        {/* Обычная HTML-форма поиска: отправляет GET-запрос на /catalog */}
        <form action="/catalog" role="search" className="flex w-full gap-2 md:max-w-sm">
          {/* Сохраняем выбранную категорию и сортировку при новом поиске */}
          {categorySlug && <input type="hidden" name="category" value={categorySlug} />}
          {sort && <input type="hidden" name="sort" value={sort} />}
          <div className="relative min-w-0 flex-1">
            {/* Подпись поля только для скринридеров */}
            <label htmlFor="catalog-search" className="sr-only">Поиск по блюдам и ингредиентам</label>
            {/* Иконка лупы внутри поля */}
            <Search aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <Input id="catalog-search" name="q" type="search" defaultValue={query} placeholder="Ролл или ингредиент" className="h-11 rounded-2xl bg-background pl-10" />
          </div>
          <Button type="submit" className="h-11 rounded-full px-5">Найти</Button>
        </form>
      </header>

      {/* Если база не готова — подсказка, иначе каталог */}
      {!catalog.databaseReady ? (
        <div className="mt-8"><DatabaseNotice /></div>
      ) : (
        <>
          {/* Горизонтальный список категорий (полоса прокрутки скрыта) */}
          <nav aria-label="Категории меню" className="flex gap-2 overflow-x-auto py-5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            <CategoryPill href="/catalog" active={!categorySlug} label="Всё меню" />
            {catalog.categories.map((category) => <CategoryPill key={category.id} href={`/catalog?category=${encodeURIComponent(category.slug)}${sort ? `&sort=${encodeURIComponent(sort)}` : ""}`} active={categorySlug === category.slug} label={category.name} />)}
          </nav>

          {/* Счётчик найденных блюд и ссылки сортировки */}
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-muted-foreground">{catalog.total} {catalog.total === 1 ? "блюдо" : "позиций"}{query ? ` по запросу «${query}»` : ""}</p>
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <SlidersHorizontal aria-hidden="true" className="text-muted-foreground" />
              <SortLink active={sort === "popular"} href={catalogHref({ ...params, sort: "popular", page: "1" })}>Популярное</SortLink>
              <SortLink active={sort === "new"} href={catalogHref({ ...params, sort: "new", page: "1" })}>Новинки</SortLink>
              <SortLink active={sort === "offers"} href={catalogHref({ ...params, sort: "offers", page: "1" })}>Предложения</SortLink>
              <SortLink active={sort === "price-asc"} href={catalogHref({ ...params, sort: "price-asc", page: "1" })}>Сначала дешевле</SortLink>
              <SortLink active={sort === "price-desc"} href={catalogHref({ ...params, sort: "price-desc", page: "1" })}>Сначала дороже</SortLink>
            </div>
          </div>

          {/* Сетка товаров */}
          <ProductGrid products={catalog.products} />

          {/* Постраничная навигация показывается только если страниц больше одной */}
          {pageCount > 1 && (
            <nav aria-label="Страницы каталога" className="mt-10 flex items-center justify-center gap-2">
              {page > 1 && <Link className="rounded-full border border-border px-4 py-2 text-xs hover:bg-secondary hover:text-secondary-foreground" href={catalogHref({ ...params, page: String(page - 1) })}>Назад</Link>}
              <span className="px-3 text-xs text-muted-foreground">{page} / {pageCount}</span>
              {page < pageCount && <Link className="rounded-full border border-border px-4 py-2 text-xs hover:bg-secondary hover:text-secondary-foreground" href={catalogHref({ ...params, page: String(page + 1) })}>Дальше</Link>}
            </nav>
          )}
        </>
      )}
    </div>
  )
}

// Кнопка-«таблетка» для выбора категории
function CategoryPill({ href, active, label }: { href: string; active: boolean; label: string }) {
  // Активная категория выделяется основным цветом
  return <Link href={href} aria-current={active ? "page" : undefined} className={`shrink-0 rounded-full border px-4 py-2.5 text-xs font-medium transition-colors ${active ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card hover:bg-secondary hover:text-secondary-foreground"}`}>{label}</Link>
}

// Ссылка выбора сортировки
function SortLink({ active, href, children }: { active: boolean; href: string; children: React.ReactNode }) {
  // Активная сортировка подсвечивается
  return <Link href={href} aria-current={active ? "page" : undefined} className={`rounded-full px-3 py-2 transition-colors ${active ? "bg-secondary text-secondary-foreground" : "text-muted-foreground hover:bg-secondary hover:text-secondary-foreground"}`}>{children}</Link>
}

// Собирает адрес каталога из параметров
function catalogHref(params: { q?: string; category?: string; sort?: string; page?: string }) {
  // Объект для параметров адреса
  const search = new URLSearchParams()
  // Добавляем только заполненные параметры
  if (params.q) search.set("q", params.q)
  if (params.category) search.set("category", params.category)
  if (params.sort) search.set("sort", params.sort)
  if (params.page) search.set("page", params.page)
  // Готовый адрес
  return `/catalog?${search.toString()}`
}
