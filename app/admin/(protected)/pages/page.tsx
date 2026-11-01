// Сообщения об успехе и ошибках
import { AdminFeedback } from "@/components/admin/admin-feedback"
// Кнопка
import { Button } from "@/components/ui/button"
// Поле ввода
import { Input } from "@/components/ui/input"
// Подпись к полю
import { Label } from "@/components/ui/label"
// Многострочное поле ввода
import { Textarea } from "@/components/ui/textarea"
// Клиент базы данных
import { prisma } from "@/lib/db"
// Серверные действия: удаление и сохранение страницы
import { deleteInfoPageAction, saveInfoPageAction } from "@/app/admin/actions"

// Страница всегда строится заново
export const dynamic = "force-dynamic"
// Параметры адреса: сообщения после действий
type SearchParams = Promise<{ error?: string; saved?: string; deleted?: string }>

// Значения полей формы информационной страницы
type PageValues = { id?: string; title: string; slug: string; content: string; sortOrder: number; isPublished: boolean; showInFooter: boolean }

// Форма создания и редактирования страницы; idPrefix делает id полей уникальными
function InfoPageForm({ page, idPrefix }: { page: PageValues; idPrefix: string }) {
  return (
    // Форма вызывает серверное действие сохранения
    <form action={saveInfoPageAction} className="grid gap-4 md:grid-cols-2">
      {/* Скрытый id нужен только при редактировании */}
      {page.id && <input type="hidden" name="id" value={page.id} />}
      {/* Заголовок страницы */}
      <div><Label htmlFor={`${idPrefix}-title`}>Заголовок</Label><Input id={`${idPrefix}-title`} name="title" required minLength={2} maxLength={120} defaultValue={page.title} className="mt-2" placeholder="О компании" /></div>
      {/* Адрес страницы; если пусто — создаётся из заголовка */}
      <div><Label htmlFor={`${idPrefix}-slug`}>Адрес страницы</Label><Input id={`${idPrefix}-slug`} name="slug" maxLength={80} defaultValue={page.slug} className="mt-2" placeholder="about" /><p className="mt-2 text-xs text-muted-foreground">Оставьте пустым — адрес создастся из заголовка.</p></div>
      {/* Текст страницы с подсказкой по разметке */}
      <div className="md:col-span-2"><Label htmlFor={`${idPrefix}-content`}>Текст</Label><Textarea id={`${idPrefix}-content`} name="content" rows={10} maxLength={20000} defaultValue={page.content} className="mt-2" /><p className="mt-2 text-xs text-muted-foreground">Абзацы разделяйте пустой строкой. Строка, начинающаяся с «## », станет подзаголовком.</p></div>
      {/* Порядок в списке и в футере */}
      <div><Label htmlFor={`${idPrefix}-order`}>Порядок</Label><Input id={`${idPrefix}-order`} name="sortOrder" type="number" min={0} max={10000} defaultValue={page.sortOrder} className="mt-2" /></div>
      {/* Переключатели: опубликована ли страница и есть ли ссылка в футере */}
      <div className="flex flex-col justify-end gap-3 text-sm">
        <label className="flex items-center gap-2"><input type="checkbox" name="isPublished" defaultChecked={page.isPublished} className="size-4 accent-primary" />Опубликована</label>
        <label className="flex items-center gap-2"><input type="checkbox" name="showInFooter" defaultChecked={page.showInFooter} className="size-4 accent-primary" />Ссылка в футере</label>
      </div>
      {/* Кнопка отправки: подпись зависит от режима */}
      <div className="md:col-span-2"><Button type="submit">{page.id ? "Сохранить страницу" : "Создать страницу"}</Button></div>
    </form>
  )
}

// Страница управления информационными страницами
export default async function AdminPagesPage({ searchParams }: { searchParams: SearchParams }) {
  // Читаем параметры адреса
  const params = await searchParams
  // Все страницы по порядку и названию
  const pages = await prisma.infoPage.findMany({ orderBy: [{ sortOrder: "asc" }, { title: "asc" }] })

  return (
    <div>
      {/* Заголовок страницы */}
      <header className="mb-7"><p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-foreground">КОНТЕНТ</p><h1 className="font-display mt-2 text-4xl tracking-tight">Страницы</h1><p className="mt-2 text-sm text-muted-foreground">О компании, доставка, оплата и другие страницы. Ссылки на них появляются в футере.</p></header>
      {/* Сообщение «Сохранено» или ошибка */}
      <AdminFeedback searchParams={params} />
      {/* Форма новой страницы: порядок по умолчанию — в конец списка */}
      <section className="mb-7 rounded-3xl border border-border/70 bg-card p-5 sm:p-7"><h2 className="mb-5 font-semibold">Новая страница</h2><InfoPageForm idPrefix="new" page={{ title: "", slug: "", content: "", sortOrder: pages.length * 10 + 10, isPublished: true, showInFooter: true }} /></section>
      {/* Список существующих страниц */}
      <div className="grid gap-4">
        {pages.map((page) => (
          <article key={page.id} className="rounded-3xl border border-border/70 bg-card p-5 sm:p-6">
            {/* Название, адрес, порядок и статус публикации */}
            <div className="mb-4 flex items-start justify-between gap-4">
              <div><h2 className="font-display text-2xl">{page.title}</h2><p className="mt-1 text-xs text-muted-foreground">/{page.slug} · порядок {page.sortOrder}{page.showInFooter ? " · в футере" : ""}</p></div>
              <span className={`rounded-full px-3 py-1.5 text-[10px] font-semibold ${page.isPublished ? "bg-secondary text-secondary-foreground" : "bg-muted text-muted-foreground"}`}>{page.isPublished ? "Опубликована" : "Черновик"}</span>
            </div>
            {/* Раскрывающаяся форма редактирования */}
            <details><summary className="cursor-pointer text-xs font-medium text-muted-foreground">Редактировать</summary><div className="mt-5"><InfoPageForm idPrefix={page.id} page={{ id: page.id, title: page.title, slug: page.slug, content: page.content, sortOrder: page.sortOrder, isPublished: page.isPublished, showInFooter: page.showInFooter }} /></div></details>
            {/* Форма удаления страницы */}
            <form action={deleteInfoPageAction} className="mt-4 border-t border-border/70 pt-3"><input type="hidden" name="id" value={page.id} /><Button type="submit" variant="ghost" size="sm" className="text-xs text-destructive hover:text-destructive">Удалить страницу</Button></form>
          </article>
        ))}
      </div>
    </div>
  )
}
