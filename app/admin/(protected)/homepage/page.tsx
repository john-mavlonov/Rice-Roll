// Сообщения об успехе и ошибках
import { AdminFeedback } from "@/components/admin/admin-feedback"
// Форма баннера
import { BannerForm } from "@/components/admin/banner-form"
// Форма порядка и видимости блоков главной
import { HomeSectionsForm } from "@/components/admin/home-sections-form"
// Карточки категорий для живого предпросмотра
import { CategoryCard } from "@/components/shop/category-card"
// Кнопка
import { Button } from "@/components/ui/button"
// Клиент базы данных
import { prisma } from "@/lib/db"
// Серверное действие: удаление баннера
import { deleteBannerAction } from "@/app/admin/actions"
// Блоки главной по умолчанию
import { DEFAULT_HOME_SECTIONS } from "@/lib/site-config"
// Настройки магазина для витрины
import { getPublicCategories, getStoreContext } from "@/lib/storefront"

// Параметры адреса: сообщения после действий
type SearchParams = Promise<{ error?: string; saved?: string; deleted?: string }>
// Страница всегда строится заново
export const dynamic = "force-dynamic"

// Страница управления главной: баннеры и блоки
export default async function AdminHomepagePage({ searchParams }: { searchParams: SearchParams }) {
  // Читаем параметры адреса
  const params = await searchParams
  // Параллельно загружаем баннеры, блоки, категории и настройки витрины
  const [banners, sections, context, categoryResult] = await Promise.all([
    prisma.banner.findMany({ orderBy: { sortOrder: "asc" } }),
    prisma.homeSection.findMany({ orderBy: { sortOrder: "asc" } }),
    getStoreContext(),
    getPublicCategories(),
  ])
  // Если блоков в базе ещё нет — берём стандартные
  const orderedSections = sections.length ? sections.map(({ key, label, isActive, sortOrder }) => ({ key, label, isActive, sortOrder })) : DEFAULT_HOME_SECTIONS

  return (
    <div>
      {/* Заголовок страницы */}
      <header className="mb-7"><p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-foreground">КОНТЕНТ</p><h1 className="font-display mt-2 text-4xl tracking-tight">Главная страница</h1><p className="mt-2 text-sm text-muted-foreground">Баннеры и порядок блоков, которые видят гости.</p></header>
      {/* Сообщение «Сохранено» или ошибка */}
      <AdminFeedback searchParams={params} />
      {/* Блок настройки секций главной */}
      <section className="mb-8 rounded-3xl border border-border/70 bg-card p-5 sm:p-7"><div className="mb-5"><p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">КОМПОЗИЦИЯ</p><h2 className="font-display mt-2 text-2xl">Блоки главной</h2></div>      <HomeSectionsForm initialSections={orderedSections} initialCategoryRows={context.settings.homeCategoryRows} initialCategoryShape={context.settings.homeCategoryShape}>
        {categoryResult.categories.length ? categoryResult.categories.map((category) => <CategoryCard key={category.id} category={category} preview />) : null}
      </HomeSectionsForm></section>
      {/* Заголовок раздела баннеров */}
      <div className="mb-4 flex items-end justify-between gap-4"><div><p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">ПРОМО</p><h2 className="font-display mt-2 text-2xl">Баннеры</h2></div><span className="text-xs text-muted-foreground">Активные баннеры показываются по порядку.</span></div>
      {/* Раскрывающаяся форма добавления баннера */}
      <section className="mb-5 rounded-3xl border border-border/70 bg-card p-5 sm:p-7"><details><summary className="cursor-pointer font-semibold">Добавить баннер</summary><div className="mt-5"><BannerForm /></div></details></section>
      {/* Список существующих баннеров */}
      <div className="space-y-4">{banners.map((banner) => <article key={banner.id} className="rounded-3xl border border-border/70 bg-card p-5 sm:p-7">
        {/* Название баннера, порядок, статус и кнопка удаления */}
        <div className="flex flex-wrap items-center justify-between gap-3"><div><p className="font-semibold">{banner.title}</p><p className="mt-1 text-xs text-muted-foreground">Порядок {banner.sortOrder} · {banner.isActive ? "Активен" : "Скрыт"}</p></div><form action={deleteBannerAction}><input type="hidden" name="id" value={banner.id} /><Button type="submit" variant="ghost" className="rounded-full text-xs text-destructive hover:text-destructive">Удалить</Button></form></div>
        {/* Раскрывающаяся форма редактирования */}
        <details className="mt-4 border-t border-border/70 pt-4"><summary className="cursor-pointer text-xs font-medium text-muted-foreground">Редактировать баннер</summary><div className="mt-5"><BannerForm banner={banner} /></div></details></article>)}</div>
      {/* Подсказка, если баннеров нет */}
      {!banners.length && <p className="rounded-3xl border border-dashed border-border px-6 py-10 text-center text-sm text-muted-foreground">Добавьте первый баннер — витрина использует стартовый баннер до этого.</p>}
    </div>
  )
}
