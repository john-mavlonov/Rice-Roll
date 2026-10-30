import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { DatabaseNotice } from "@/components/shop/database-notice"
import { ProductDetail } from "@/components/shop/product-detail"
import { ProductGrid } from "@/components/shop/product-grid"
import { RecentlyViewedShelf } from "@/components/shop/recently-viewed-shelf"
import { getCategoryBySlug, getProductBySlug } from "@/lib/storefront"

export const dynamic = "force-dynamic"
type RouteParams = Promise<{ slug: string }>

export async function generateMetadata({ params }: { params: RouteParams }): Promise<Metadata> {
  const { slug } = await params
  const result = await getProductBySlug(slug)
  if (!result.product) return { title: "Блюдо меню" }
  return {
    title: result.product.name,
    description: result.product.shortDescription || result.product.description,
    openGraph: {
      type: "website",
      title: result.product.name,
      description: result.product.shortDescription || result.product.description,
      images: [{ url: result.product.imageUrl, alt: result.product.imageAlt }],
    },
  }
}

export default async function ProductPage({ params }: { params: RouteParams }) {
  const { slug } = await params
  const result = await getProductBySlug(slug)
  if (result.databaseReady && !result.product) notFound()
  if (!result.databaseReady) return <div className="mx-auto max-w-[1440px] px-4 py-10 sm:px-6 lg:px-10"><DatabaseNotice /></div>

  const related = result.product ? await getCategoryBySlug(result.product.categorySlug) : null
  const recommendations = related?.products.filter((product) => product.id !== result.product?.id).slice(0, 4) ?? []
  const jsonLd = result.product ? {
    "@context": "https://schema.org",
    "@type": "Product",
    name: result.product.name,
    description: result.product.description,
    image: result.product.images.map((image) => image.url),
    category: result.product.categoryName,
    offers: { "@type": "Offer", priceCurrency: "RUB", price: result.product.price, availability: result.product.status === "ACTIVE" ? "https://schema.org/InStock" : "https://schema.org/OutOfStock" },
  } : null
  const safeJsonLd = jsonLd ? JSON.stringify(jsonLd).replace(/</g, "\\u003c") : ""

  return (
    <>
      {result.product && <ProductDetail product={result.product} />}
      {safeJsonLd && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd }} />}
      <RecentlyViewedShelf excludeId={result.product?.id} />
      {recommendations.length > 0 && <section className="mx-auto max-w-[1440px] px-4 pb-16 sm:px-6 lg:px-10"><div className="mb-6"><p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-store-accent">ЕЩЁ ИЗ ЭТОЙ КАТЕГОРИИ</p><h2 className="font-display mt-2 text-3xl">Может понравиться</h2></div><ProductGrid products={recommendations} /></section>}
    </>
  )
}
