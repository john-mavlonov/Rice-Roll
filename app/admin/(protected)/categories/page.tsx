import Image from "next/image"
import { Trash2 } from "lucide-react"
// Диалог добавления и редактирования
import { AdminFormDialog } from "@/components/admin/admin-form-dialog"
// Сообщения об успехе и ошибках
import { AdminFeedback } from "@/components/admin/admin-feedback"
import { ConfirmActionForm } from "@/components/admin/confirm-action-form"
// Настройки отображения категорий на главной
import { CategoryDisplaySettings } from "@/components/admin/category-display-settings"
// Форма создания и правки категории
import { CategoryForm } from "@/components/admin/category-form"
// Кнопка и статусы
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
// Клиент базы данных
import { prisma } from "@/lib/db"
// Серверное действие: удаление категории
import { deleteCategoryAction } from "@/app/admin/actions"

// Страница всегда строится заново, чтобы данные были свежими
export const dynamic = "force-dynamic"
// Параметры адреса: сообщения после действий
type SearchParams = Promise<{ error?: string; saved?: string; deleted?: string }>

// Страница управления категориями меню
export default async function AdminCategoriesPage({ searchParams }: { searchParams: SearchParams }) {
  // Читаем параметры адреса
  const params = await searchParams
  // Категории и число рядов для главной загружаются параллельно
  const [categories, settings] = await Promise.all([
    prisma.category.findMany({ include: { _count: { select: { products: true } } }, orderBy: [{ sortOrder: "asc" }, { name: "asc" }] }),
    prisma.storeSettings.findUnique({ where: { id: "default" }, select: { homeCategoryGridTemplateRows: true, homeCategoryGridAutoColumns: true, homeCategoryShape: true, homeCategoryShowText: true, homeCategoryShowArrow: true, homeCategoryHoverAnimation: true } }),
  ])
  return (
    <div>
      <header className="mb-7 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">СТРУКТУРА МЕНЮ</p>
          <h1 className="font-serif mt-2 text-4xl tracking-tight">Категории</h1>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">Разделы меню, порядок показа и видимость.</p>
        </div>
        <div className="flex items-center gap-2">
          <CategoryDisplaySettings initialGridTemplateRows={settings?.homeCategoryGridTemplateRows ?? "repeat(1, minmax(0, 1fr))"} initialGridAutoColumns={settings?.homeCategoryGridAutoColumns ?? "min(80vw, 24rem)"} initialShape={settings?.homeCategoryShape ?? "rectangle"} initialShowText={settings?.homeCategoryShowText ?? true} initialShowArrow={settings?.homeCategoryShowArrow ?? true} initialHoverAnimation={settings?.homeCategoryHoverAnimation ?? true} previewCategories={categories.filter((category) => category.isActive).slice(0, 6).map(({ id, name, description, imageUrl }) => ({ id, name, description, imageUrl }))} />
          <AdminFormDialog mode="create" title="Новая категория" description="Создайте раздел, чтобы сгруппировать блюда в меню." triggerLabel="Добавить категорию">
            <CategoryForm />
          </AdminFormDialog>
        </div>
      </header>
      {/* Сообщение «Сохранено» или ошибка */}
      <AdminFeedback searchParams={params} />
      <section className="overflow-hidden rounded-3xl border border-border/70 bg-card">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/70 px-4 py-3 sm:px-5">
          <p className="text-sm font-medium">Разделы меню</p>
          <p className="text-xs text-muted-foreground">Разделов меню: {categories.length}</p>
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
                <ConfirmActionForm
                  action={deleteCategoryAction}
                  confirmation={{ title: `Удалить категорию «${category.name}»?`, description: "Категория будет удалена из меню. Это действие нельзя отменить.", confirmLabel: "Удалить" }}
                >
                  <input type="hidden" name="id" value={category.id} />
                  <Button type="submit" variant="ghost" size="icon-sm" aria-label={`Удалить категорию ${category.name}`} disabled={category._count.products > 0} title={category._count.products > 0 ? "Сначала перенесите блюда в другой раздел" : "Удалить категорию"} className="text-destructive hover:text-destructive">
                    <Trash2 aria-hidden="true" />
                  </Button>
                </ConfirmActionForm>
              </div>
            </article>
          ))}
          {!categories.length ? <p className="px-6 py-14 text-center text-sm text-muted-foreground">Пока нет категорий. Добавьте первый раздел меню.</p> : null}
        </div>
      </section>
    </div>
  )
}
