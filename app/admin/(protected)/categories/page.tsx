import Image from "next/image"
// Диалог добавления и редактирования
import { AdminFormDialog } from "@/components/admin/admin-form-dialog"
// Сообщения об успехе и ошибках
import { AdminFeedback } from "@/components/admin/admin-feedback"
import { DeleteCategoryForm } from "@/components/admin/delete-category-form"
// Настройки отображения категорий на главной
import { CategoryDisplaySettings } from "@/components/admin/category-display-settings"
// Форма создания и правки категории
import { CategoryForm } from "@/components/admin/category-form"
// Статусы категории
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { AdminListPagination } from "@/components/admin/admin-list-pagination"
// Клиент базы данных
import type { Prisma } from "@prisma/client"
import { prisma } from "@/lib/db"
import { getAdminPath } from "@/lib/admin-path"
// Страница всегда строится заново, чтобы данные были свежими
export const dynamic = "force-dynamic"
// Параметры адреса: сортировка, пагинация и сообщения после действий
type SearchParams = Promise<{ error?: string; saved?: string; deleted?: string; sort?: string; page?: string; perPage?: string }>

const categorySortOptions = [
  { value: "order_asc", label: "По порядку показа (по возрастанию)", orderBy: [{ sortOrder: "asc" }, { name: "asc" }] },
  { value: "order_desc", label: "По порядку показа (по убыванию)", orderBy: [{ sortOrder: "desc" }, { name: "asc" }] },
  { value: "created_desc", label: "По дате добавления: сначала новые", orderBy: [{ createdAt: "desc" }, { id: "desc" }] },
  { value: "created_asc", label: "По дате добавления: сначала старые", orderBy: [{ createdAt: "asc" }, { id: "asc" }] },
  { value: "name_asc", label: "По названию (А → Я)", orderBy: [{ name: "asc" }] },
] as const satisfies ReadonlyArray<{ value: string; label: string; orderBy: Prisma.CategoryOrderByWithRelationInput[] }>

// Страница управления категориями меню
export default async function AdminCategoriesPage({ searchParams }: { searchParams: SearchParams }) {
  // Читаем параметры адреса, сортировку и ограниченный выбор размера страницы
  const params = await searchParams
  const activeSort = categorySortOptions.find((option) => option.value === params.sort) ?? categorySortOptions[0]
  const sort = activeSort.value
  const requestedPageSize = Number.parseInt(params.perPage ?? "10", 10)
  const pageSize = ([10, 20, 50, 100] as const).find((size) => size === requestedPageSize) ?? 10
  const requestedPage = Math.max(1, Number.parseInt(params.page ?? "1", 10) || 1)
  const [categoryCount, settings, categoryOptions, previewCategories, adminPath] = await Promise.all([
    prisma.category.count(),
    prisma.storeSettings.findUnique({ where: { id: "default" }, select: { homeCategoryDisplayMode: true, homeCategoryGridTemplateRows: true, homeCategoryGridAutoColumns: true, homeCategoryShape: true, homeCategoryShowText: true, homeCategoryShowArrow: true, homeCategoryHoverAnimation: true } }),
    prisma.category.findMany({ orderBy: [{ sortOrder: "asc" }, { name: "asc" }], select: { id: true, name: true } }),
    prisma.category.findMany({ where: { isActive: true }, orderBy: [{ sortOrder: "asc" }, { name: "asc" }], take: 6, select: { id: true, name: true, description: true, imageUrl: true } }),
    getAdminPath(),
  ])
  const pageCount = Math.max(1, Math.ceil(categoryCount / pageSize))
  const page = Math.min(requestedPage, pageCount)
  const categories = await prisma.category.findMany({
    include: { _count: { select: { products: true } } },
    orderBy: activeSort.orderBy,
    skip: (page - 1) * pageSize,
    take: pageSize,
  })
  return (
    <div>
      <header className="mb-7 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">СТРУКТУРА МЕНЮ</p>
          <h1 className="font-serif mt-2 text-4xl tracking-tight">Категории</h1>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">Разделы меню, порядок показа и видимость.</p>
        </div>
        <div className="flex items-center gap-2">
          <CategoryDisplaySettings initialLayoutMode={settings?.homeCategoryDisplayMode ?? "horizontal"} initialGridTemplateRows={settings?.homeCategoryGridTemplateRows ?? "repeat(1, minmax(0, 1fr))"} initialGridAutoColumns={settings?.homeCategoryGridAutoColumns ?? "min(80vw, 24rem)"} initialShape={settings?.homeCategoryShape ?? "rectangle"} initialShowText={settings?.homeCategoryShowText ?? true} initialShowArrow={settings?.homeCategoryShowArrow ?? true} initialHoverAnimation={settings?.homeCategoryHoverAnimation ?? true} previewCategories={previewCategories.map(({ id, name, description, imageUrl }) => ({ id, name, description, imageUrl }))} />
          <AdminFormDialog mode="create" title="Новая категория" description="Создайте раздел, чтобы сгруппировать блюда в меню." triggerLabel="Добавить категорию" overlayClassName="bg-background">
            <CategoryForm />
          </AdminFormDialog>
        </div>
      </header>
      {/* Сообщение «Сохранено» или ошибка */}
      <AdminFeedback searchParams={params} />
      <form action={`${adminPath}/categories`} method="get" className="mb-5 flex flex-wrap items-center gap-2">
        <input type="hidden" name="perPage" value={pageSize} />
        <label htmlFor="category-sort" className="text-xs text-muted-foreground">Сортировка</label>
        <select id="category-sort" name="sort" defaultValue={sort} className="h-10 rounded-full border border-input bg-background px-4 text-sm text-foreground">
          {categorySortOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
        </select>
        <Button type="submit" variant="outline" size="sm" className="h-10 rounded-full px-4">Применить</Button>
      </form>
      <section className="overflow-hidden rounded-3xl border border-border/70 bg-card">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/70 px-4 py-3 sm:px-5">
          <p className="text-sm font-medium">Разделы меню</p>
          <p className="text-xs text-muted-foreground">Разделов меню: {categoryCount}</p>
        </div>
        <div className="divide-y divide-border/70">
          {categories.map((category) => (
            <article key={category.id} className="flex flex-col justify-between gap-4 p-4 sm:flex-row sm:items-center sm:px-5">
              <div className="flex min-w-0 items-center gap-4">
                <div className="relative size-14 shrink-0 overflow-hidden rounded-2xl bg-muted">
                  {category.imageUrl ? <Image src={category.imageUrl} alt="" fill sizes="56px" className="object-cover" /> : <div className="flex size-full items-center justify-center font-serif text-xl text-muted-foreground">{category.name.slice(0, 1)}</div>}
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2"><h2 className="truncate font-medium">{category.name}</h2><Badge variant={category.isActive ? "secondary" : "outline"}>{category.isActive ? "В меню" : "Скрыта"}</Badge></div>
                  <p className="mt-1 truncate text-xs text-muted-foreground">/{category.slug} · {category._count.products} блюд · порядок {category.sortOrder}</p>
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-2 sm:justify-end">
                <AdminFormDialog mode="edit" title={category.name} description="Измените название, порядок, изображение или видимость раздела." triggerLabel="Редактировать">
                  <CategoryForm category={{ id: category.id, name: category.name, description: category.description, imageUrl: category.imageUrl, sortOrder: category.sortOrder, isActive: category.isActive }} />
                </AdminFormDialog>
                <DeleteCategoryForm
                  categoryId={category.id}
                  categoryName={category.name}
                  productCount={category._count.products}
                  categories={categoryOptions.filter((item) => item.id !== category.id)}
                />
              </div>
            </article>
          ))}
          {!categories.length ? <p className="px-6 py-14 text-center text-sm text-muted-foreground">Пока нет категорий. Добавьте первый раздел меню.</p> : null}
        </div>
      </section>
      <AdminListPagination pathname={`${adminPath}/categories`} page={page} pageCount={pageCount} pageSize={pageSize} totalItems={categoryCount} itemLabel="категорий" filters={{ sort: sort !== "order_asc" ? sort : undefined }} />
    </div>
  )
}
