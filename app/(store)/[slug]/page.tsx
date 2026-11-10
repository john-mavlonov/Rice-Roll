// Тип метаданных страницы (заголовок, описание)
import type { Metadata } from "next"
// Показ страницы 404
import { notFound } from "next/navigation"
// Получение информационной страницы из базы по адресу
import { ADMIN_NOT_FOUND_SLUG } from "@/lib/admin-path"
import { getInfoPageBySlug } from "@/lib/storefront"
import { sanitizeInfoPageContent } from "@/lib/info-page-content"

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
    <article className="mx-auto max-w-3xl px-4 pb-20 pt-10 sm:px-6 sm:pt-16">
      {/* Шапка статьи: подпись и заголовок */}
      <header className="mb-8 border-b border-border/70 pb-8">
        <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-foreground">ИНФОРМАЦИЯ</p>
        <h1 className="font-display mt-2 text-balance text-4xl font-medium tracking-[-0.04em] sm:text-5xl">{page.title}</h1>
      </header>
      {/* Содержимое проходит серверную очистку от небезопасной разметки */}
      <div className="rich-page-content text-pretty leading-7 text-foreground/85 [&_a]:text-primary [&_a]:underline [&_blockquote]:my-5 [&_blockquote]:border-l-2 [&_blockquote]:pl-4 [&_h2]:font-display [&_h2]:mt-10 [&_h2]:text-2xl [&_h3]:font-display [&_h3]:mt-8 [&_h3]:text-xl [&_li]:my-1 [&_ol]:my-4 [&_ol]:list-decimal [&_ol]:pl-6 [&_p]:mt-4 [&_p:first-child]:mt-0 [&_ul]:my-4 [&_ul]:list-disc [&_ul]:pl-6 [&_img]:h-auto [&_img]:max-w-full" dangerouslySetInnerHTML={{ __html: sanitizeInfoPageContent(page.content) }} />
    </article>
  )
}
