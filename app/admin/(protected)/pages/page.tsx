import { Trash2 } from "lucide-react"
// Диалог добавления и редактирования
import { AdminFormDialog } from "@/components/admin/admin-form-dialog"
// Сообщения об успехе и ошибках
import { AdminFeedback } from "@/components/admin/admin-feedback"
import { ConfirmActionForm } from "@/components/admin/confirm-action-form"
import { InfoPageRichEditor } from "@/components/admin/info-page-rich-editor"
// Статус публикации
import { Badge } from "@/components/ui/badge"
// Кнопка
import { Button } from "@/components/ui/button"
// Поле ввода
import { Input } from "@/components/ui/input"
// Подпись к полю
import { Label } from "@/components/ui/label"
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
      {/* Мини-редактор сохраняет безопасную HTML-разметку страницы */}
      <div className="md:col-span-2"><Label>Текст страницы</Label><div className="mt-2"><InfoPageRichEditor initialContent={page.content} /></div></div>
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
      <header className="mb-7 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">КОНТЕНТ</p>
          <h1 className="font-serif mt-2 text-4xl tracking-tight">Страницы сайта</h1>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">Информация о компании, доставке, оплате и правилах.</p>
        </div>
        <AdminFormDialog mode="create" title="Новая страница" description="Добавьте информационную страницу и решите, публиковать ли её сразу." triggerLabel="Добавить страницу" headerPosition="relative">
          <InfoPageForm idPrefix="new" page={{ title: "", slug: "", content: "", sortOrder: pages.length * 10 + 10, isPublished: true, showInFooter: true }} />
        </AdminFormDialog>
      </header>
      {/* Сообщение «Сохранено» или ошибка */}
      <AdminFeedback searchParams={params} />
      <section className="overflow-hidden rounded-3xl border border-border/70 bg-card">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/70 px-4 py-3 sm:px-5">
          <p className="text-sm font-medium">Контент</p>
          <p className="text-xs text-muted-foreground">Информационных страниц: {pages.length}</p>
        </div>
        <div className="divide-y divide-border/70">
          {pages.map((page) => (
            <article key={page.id} className="flex flex-col justify-between gap-4 p-4 sm:flex-row sm:items-center sm:px-5">
              <div className="flex min-w-0 items-center gap-4">
                <div className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-secondary text-secondary-foreground"><span className="font-serif text-xl">{page.title.slice(0, 1)}</span></div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2"><h2 className="truncate font-medium">{page.title}</h2><Badge variant={page.isPublished ? "secondary" : "outline"}>{page.isPublished ? "Опубликована" : "Черновик"}</Badge></div>
                  <p className="mt-1 truncate text-xs text-muted-foreground">/{page.slug} · порядок {page.sortOrder}{page.showInFooter ? " · ссылка в футере" : ""}</p>
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-2 sm:justify-end">
                <AdminFormDialog mode="edit" title={page.title} description="Обновите текст, адрес страницы, порядок и параметры публикации." triggerLabel="Редактировать" headerPosition="relative">
                  <InfoPageForm idPrefix={page.id} page={{ id: page.id, title: page.title, slug: page.slug, content: page.content, sortOrder: page.sortOrder, isPublished: page.isPublished, showInFooter: page.showInFooter }} />
                </AdminFormDialog>
                <ConfirmActionForm
                  action={deleteInfoPageAction}
                  confirmation={{ title: `Удалить страницу «${page.title}»?`, description: "Страница будет удалена с сайта. Это действие нельзя отменить.", confirmLabel: "Удалить" }}
                >
                  <input type="hidden" name="id" value={page.id} />
                  <Button type="submit" variant="ghost" size="icon-sm" aria-label={`Удалить страницу ${page.title}`} className="text-destructive hover:text-destructive">
                    <Trash2 aria-hidden="true" />
                  </Button>
                </ConfirmActionForm>
              </div>
            </article>
          ))}
          {!pages.length ? <p className="px-6 py-14 text-center text-sm text-muted-foreground">Пока нет информационных страниц. Добавьте первую.</p> : null}
        </div>
      </section>
    </div>
  )
}
