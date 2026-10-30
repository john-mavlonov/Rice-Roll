import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { ProductGrid } from "@/components/shop/product-grid"
import { DatabaseNotice } from "@/components/shop/database-notice"
import { getCategoryBySlug } from "@/lib/storefront"

export const dynamic = "force-dynamic"
type RouteParams = Promise<{ slug: string }>

export async function generateMetadata({ params }: { params: RouteParams }): Promise<Metadata> {
  const { slug } = await params
  const result = await getCategoryBySlug(slug)
  return {
    title: result.category?.name ?? "Раздел меню",
    description: result.category?.description ?? "Блюда из меню NAMI.",
  }
}

export default async function CategoryPage({ params }: { params: RouteParams }) {
  const { slug } = await params
  const result = await getCategoryBySlug(slug)
  if (result.databaseReady && !result.category) notFound()

  return (
    <div className="mx-auto max-w-[1440px] px-4 pb-16 pt-8 sm:px-6 sm:pt-12 lg:px-10 lg:pt-16">
      <nav aria-label="Хлебные крошки" className="mb-6 text-xs text-muted-foreground"><Link href="/catalog" className="hover:text-foreground">Меню</Link><span className="px-2">/</span><span>{result.category?.name ?? "Раздел"}</span></nav>
      {!result.databaseReady ? <DatabaseNotice /> : (
        <>
          <header className="mb-8 max-w-3xl">
            <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-store-accent">КАТЕГОРИЯ</p>
            <h1 className="font-display mt-2 text-4xl font-medium tracking-[-0.04em] sm:text-5xl">{result.category?.name}</h1>
            {result.category?.description && <p className="mt-3 text-sm leading-6 text-muted-foreground">{result.category.description}</p>}
          </header>
          <ProductGrid products={result.products} />
        </>
      )}
    </div>
  )
}
