// Тип метаданных страницы
import type { Metadata } from "next"
// Показ страницы 404
import { notFound } from "next/navigation"
// Уведомление о том, что база не настроена
import { DatabaseNotice } from "@/components/shop/database-notice"
// Подробная карточка товара
import { ProductDetail } from "@/components/shop/product-detail"
// Сетка карточек товаров
import { ProductGrid } from "@/components/shop/product-grid"
// Полка «Вы недавно смотрели»
import { RecentlyViewedShelf } from "@/components/shop/recently-viewed-shelf"
// Загрузка категории и товара
import { getCategoryBySlug, getProductBySlug } from "@/lib/storefront"

// Страница всегда строится заново
export const dynamic = "force-dynamic"
// Параметры адреса (промис в Next.js 16)
type RouteParams = Promise<{ slug: string }>

// Заголовок, описание и превью для соцсетей
export async function generateMetadata({ params }: { params: RouteParams }): Promise<Metadata> {
  // Адрес товара
  const { slug } = await params
  // Загружаем товар
  const result = await getProductBySlug(slug)
  // Если товара нет — общий заголовок
  if (!result.product) return { title: "Блюдо меню" }
  return {
    title: result.product.name,
    // Описание: короткое, а если его нет — полное
    description: result.product.shortDescription || result.product.description,
    // Данные для превью ссылки в соцсетях
    openGraph: {
      type: "website",
      title: result.product.name,
      description: result.product.shortDescription || result.product.description,
      images: [{ url: result.product.imageUrl, alt: result.product.imageAlt }],
    },
  }
}

// Страница одного товара
export default async function ProductPage({ params }: { params: RouteParams }) {
  // Адрес товара
  const { slug } = await params
  // Загружаем товар
  const result = await getProductBySlug(slug)
  // База работает, но товара нет — 404
  if (result.databaseReady && !result.product) notFound()
  // База не готова — подсказка
  if (!result.databaseReady) return <div className="mx-auto max-w-[1440px] px-4 py-10 sm:px-6 lg:px-10"><DatabaseNotice /></div>

  // Товары той же категории для блока рекомендаций
  const related = result.product ? await getCategoryBySlug(result.product.categorySlug) : null
  // Исключаем текущий товар и берём до четырёх
  const recommendations = related?.products.filter((product) => product.id !== result.product?.id).slice(0, 4) ?? []
  // Структурированные данные для поисковиков (schema.org)
  const jsonLd = result.product ? {
    "@context": "https://schema.org",
    "@type": "Product",
    name: result.product.name,
    description: result.product.description,
    image: result.product.images.map((image) => image.url),
    category: result.product.categoryName,
    // Предложение: цена в рублях и наличие
    offers: { "@type": "Offer", priceCurrency: "RUB", price: result.product.price, availability: result.product.status === "ACTIVE" ? "https://schema.org/InStock" : "https://schema.org/OutOfStock" },
  } : null
  // Экранируем "<", чтобы в данных нельзя было закрыть тег script
  const safeJsonLd = jsonLd ? JSON.stringify(jsonLd).replace(/</g, "\\u003c") : ""

  return (
    <>
      {/* Подробная карточка товара */}
      {result.product && <ProductDetail product={result.product} />}
      {/* Скрытые данные для поисковиков */}
      {safeJsonLd && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd }} />}
      {/* Полка недавно просмотренных товаров */}
      <RecentlyViewedShelf excludeId={result.product?.id} />
      {/* Рекомендации из той же категории */}
      {recommendations.length > 0 && <section className="mx-auto max-w-[1440px] px-4 pb-16 sm:px-6 lg:px-10"><div className="mb-6"><p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-foreground">ЕЩЁ ИЗ ЭТОЙ КАТЕГОРИИ</p><h2 className="font-display mt-2 text-3xl">Может понравиться</h2></div><ProductGrid products={recommendations} /></section>}
    </>
  )
}
