// Сообщения об успехе и ошибках
import { AdminFeedback } from "@/components/admin/admin-feedback"
// Форма создания и правки категории
import { CategoryForm } from "@/components/admin/category-form"
// Кнопка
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
  // Все категории с числом товаров, по порядку и названию
  const categories = await prisma.category.findMany({ include: { _count: { select: { products: true } } }, orderBy: [{ sortOrder: "asc" }, { name: "asc" }] })
  return (
    <div>
      {/* Заголовок страницы */}
      <header className="mb-7"><p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-foreground">СТРУКТУРА МЕНЮ</p><h1 className="font-display mt-2 text-4xl tracking-tight">Категории</h1><p className="mt-2 text-sm text-muted-foreground">Порядок, изображения и видимость разделов.</p></header>
      {/* Сообщение «Сохранено» или ошибка */}
      <AdminFeedback searchParams={params} />
      {/* Форма новой категории */}
      <section className="mb-7 rounded-3xl border border-border/70 bg-card p-5 sm:p-7"><h2 className="mb-5 font-semibold">Новая категория</h2><CategoryForm /></section>
      {/* Карточки существующих категорий: две колонки на больших экранах */}
      <div className="grid gap-4 xl:grid-cols-2">
        {categories.map((category) => <article key={category.id} className="rounded-3xl border border-border/70 bg-card p-5 sm:p-6">
          {/* Название, адрес, число товаров и порядок */}
          <div className="mb-4 flex items-start justify-between gap-4"><div><h2 className="font-display text-2xl">{category.name}</h2><p className="mt-1 text-xs text-muted-foreground">/{category.slug} · {category._count.products} товаров · порядок {category.sortOrder}</p></div>
            {/* Бейдж: показывается категория или скрыта */}
            <span className={`rounded-full px-3 py-1.5 text-[10px] font-semibold ${category.isActive ? "bg-secondary text-secondary-foreground" : "bg-muted text-muted-foreground"}`}>{category.isActive ? "Показывается" : "Скрыта"}</span></div>
          {/* Раскрывающийся блок с формой редактирования */}
          <details><summary className="cursor-pointer text-xs font-medium text-muted-foreground">Редактировать</summary><div className="mt-5"><CategoryForm category={{ id: category.id, name: category.name, description: category.description, imageUrl: category.imageUrl, sortOrder: category.sortOrder, isActive: category.isActive }} /></div></details>
          {/* Форма удаления; кнопка отключена, пока в категории есть товары */}
          <form action={deleteCategoryAction} className="mt-4 border-t border-border/70 pt-3"><input type="hidden" name="id" value={category.id} /><Button type="submit" variant="ghost" size="sm" className="text-xs text-destructive hover:text-destructive" disabled={category._count.products > 0} title={category._count.products > 0 ? "Сначала перенесите товары" : undefined}>Удалить категорию</Button></form></article>)}
      </div>
    </div>
  )
}
