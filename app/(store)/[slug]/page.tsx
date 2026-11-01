import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { getInfoPageBySlug } from "@/lib/storefront"

type Params = Promise<{ slug: string }>

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { slug } = await params
  const page = await getInfoPageBySlug(slug)
  return { title: page?.title ?? "Страница не найдена" }
}

function renderContent(content: string) {
  return content
    .split(/\n{2,}/)
    .map((block) => block.trim())
    .filter(Boolean)
    .map((block, index) => {
      if (block.startsWith("## ")) {
        return <h2 key={index} className="font-display mt-10 text-2xl tracking-tight first:mt-0">{block.slice(3)}</h2>
      }
      return <p key={index} className="mt-4 whitespace-pre-line text-pretty leading-7 text-foreground/85 first:mt-0">{block}</p>
    })
}

export default async function InfoPage({ params }: { params: Params }) {
  const { slug } = await params
  const page = await getInfoPageBySlug(slug)
  if (!page) notFound()

  return (
    <article className="mx-auto max-w-3xl px-4 pb-20 pt-10 sm:px-6 sm:pt-16">
      <header className="mb-8 border-b border-border/70 pb-8">
        <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-foreground">ИНФОРМАЦИЯ</p>
        <h1 className="font-display mt-2 text-balance text-4xl font-medium tracking-[-0.04em] sm:text-5xl">{page.title}</h1>
      </header>
      <div>{renderContent(page.content)}</div>
    </article>
  )
}
