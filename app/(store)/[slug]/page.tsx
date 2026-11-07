// Тип метаданных страницы (заголовок, описание)
import type { Metadata } from "next"
// Показ страницы 404
import { notFound } from "next/navigation"
// Получение информационной страницы из базы по адресу
import { ADMIN_NOT_FOUND_SLUG } from "@/lib/admin-path"
import { getInfoPageBySlug } from "@/lib/storefront"

// Параметры адреса: в Next.js 16 это промис, его нужно ждать через await
type Params = Promise<{ slug: string }>

// Формирует заголовок вкладки браузера для страницы
export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  // Берём адрес страницы
  const { slug } = await params
  if (slug === ADMIN_NOT_FOUND_SLUG) return { title: "Страница не найдена" }
  // Загружаем страницу
  const page = await getInfoPageBySlug(slug)
  // Заголовок страницы или запасной текст
  return { title: page?.title ?? "Страница не найдена" }
}

// Превращает простой текст в HTML: абзацы и заголовки
function renderContent(content: string) {
  return content
    // Делим текст на блоки по пустым строкам
    .split(/\n{2,}/)
    // Убираем пробелы по краям блоков
    .map((block) => block.trim())
    // Выбрасываем пустые блоки
    .filter(Boolean)
    // Каждый блок превращаем в элемент
    .map((block, index) => {
      // Блок, начинающийся с "## ", — это заголовок второго уровня
      if (block.startsWith("## ")) {
        return <h2 key={index} className="font-display mt-10 text-2xl tracking-tight first:mt-0">{block.slice(3)}</h2>
      }
      // Остальное — обычный абзац (переносы строк сохраняются)
      return <p key={index} className="mt-4 whitespace-pre-line text-pretty leading-7 text-foreground/85 first:mt-0">{block}</p>
    })
}

// Страница с произвольным текстом (например «О компании»)
export default async function InfoPage({ params }: { params: Params }) {
  // Берём адрес страницы
  const { slug } = await params
  if (slug === ADMIN_NOT_FOUND_SLUG) notFound()
  // Загружаем страницу из базы
  const page = await getInfoPageBySlug(slug)
  // Если страницы нет — показываем 404
  if (!page) notFound()

  return (
    // Узкая колонка для комфортного чтения
    <article className="mx-auto max-w-4xl px-4 pb-20 pt-8 sm:px-6 sm:pt-12">
      {/* Шапка статьи: подпись и заголовок */}
      <header className="mb-8 rounded-[1.75rem] border border-border/70 bg-card p-5 shadow-sm sm:p-8">
        <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">ИНФОРМАЦИЯ</p>
        <h1 className="font-display mt-2 text-balance text-4xl font-medium tracking-[-0.04em] sm:text-5xl">{page.title}</h1>
      </header>
      {/* Текст страницы */}
      <div className="rounded-[1.75rem] border border-border/70 bg-card p-5 shadow-sm sm:p-8">{renderContent(page.content)}</div>
    </article>
  )
}
