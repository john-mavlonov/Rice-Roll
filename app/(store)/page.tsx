import type { Metadata } from "next"
import Link from "next/link"
import { ArrowRight, Check, Clock3, HeartHandshake, Leaf } from "lucide-react"
import { Button } from "@/components/ui/button"
import { CategoryCard } from "@/components/shop/category-card"
import { ProductGrid } from "@/components/shop/product-grid"
import { StoreHero } from "@/components/shop/store-hero"
import { DatabaseNotice } from "@/components/shop/database-notice"
import { getStoreContext, getPublicCategories, getProductsByFlag } from "@/lib/storefront"
import { getRestaurantStatus } from "@/lib/schedule"
import { DEFAULT_BANNER } from "@/lib/site-config"

export const dynamic = "force-dynamic"
export const metadata: Metadata = {
  title: "Суши и роллы с доставкой",
  description: "Фирменные роллы, свежие сеты и нигири NAMI. Закажите доставку или заберите сами.",
}

export default async function HomePage() {
  const [context, categoryResult, popular, fresh, promotions] = await Promise.all([
    getStoreContext(),
    getPublicCategories(),
    getProductsByFlag("isPopular", 4),
    getProductsByFlag("isNew", 4),
    getProductsByFlag("isPromotion", 4),
  ])
  const status = context.databaseReady
    ? getRestaurantStatus(context.settings, context.workingHours)
    : { isOpen: false, label: "Приём заказов после настройки магазина", nextOpening: null }
  const banner = context.banners[0] ?? DEFAULT_BANNER
  const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/$/, "")
  const restaurantJsonLd = JSON.stringify({
    "@context": "https://schema.org",
    "@type": "SushiRestaurant",
    name: context.settings.name,
    description: context.settings.tagline,
    image: `${siteUrl}${banner.imageUrl}`,
    url: siteUrl,
    servesCuisine: ["Japanese", "Sushi"],
    telephone: context.settings.phone || undefined,
    address: context.settings.address ? { "@type": "PostalAddress", streetAddress: context.settings.address } : undefined,
  }).replace(/</g, "\\u003c")
  const sectionLabel = (key: string, fallback: string) => context.homeSections.find((section) => section.key === key)?.label || fallback

  const sections = new Map<string, React.ReactNode>()
  if (categoryResult.categories.length) {
    sections.set("categories", (
      <section key="categories" className="mx-auto max-w-[1440px] px-4 py-12 sm:px-6 sm:py-16 lg:px-10 lg:py-20">
        <SectionHeading eyebrow="НАЙДИТЕ СВОЁ" title={sectionLabel("categories", "С чего начнём?")} href="/catalog" linkLabel="Всё меню" />
        <div className="mt-7 grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">
          {categoryResult.categories.map((category) => <CategoryCard key={category.id} category={category} />)}
        </div>
      </section>
    ))
  }
  if (popular.products.length) {
    sections.set("popular", (
      <section key="popular" className="mx-auto max-w-[1440px] px-4 py-12 sm:px-6 sm:py-16 lg:px-10 lg:py-20">
        <SectionHeading eyebrow="ПРОВЕРЕНО ВРЕМЕНЕМ" title={sectionLabel("popular", "Часто выбирают")} href="/catalog?sort=popular" linkLabel="Смотреть все" />
        <div className="mt-7"><ProductGrid products={popular.products} /></div>
      </section>
    ))
  }
  if (fresh.products.length) {
    sections.set("new", (
      <section key="new" className="bg-secondary/55">
        <div className="mx-auto max-w-[1440px] px-4 py-12 sm:px-6 sm:py-16 lg:px-10 lg:py-20">
          <SectionHeading eyebrow="НОВОЕ В МЕНЮ" title={sectionLabel("new", "Вкус с характером")} href="/catalog?sort=new" linkLabel="Все новинки" />
          <div className="mt-7"><ProductGrid products={fresh.products} /></div>
        </div>
      </section>
    ))
  }
  if (promotions.products.length) {
    sections.set("promotions", (
      <section className="mx-auto max-w-[1440px] px-4 py-12 sm:px-6 sm:py-16 lg:px-10 lg:py-20">
        <SectionHeading eyebrow="СЕЙЧАС ОСОБЕННО ВЫГОДНО" title={sectionLabel("promotions", "Хороший повод")} href="/catalog?sort=offers" linkLabel="Все предложения" />
        <div className="mt-7"><ProductGrid products={promotions.products} /></div>
      </section>
    ))
  }
  sections.set("about", (
    <section key="about" className="mx-auto max-w-[1440px] px-4 pb-14 pt-5 sm:px-6 sm:pb-20 lg:px-10">
      <div className="grid gap-8 rounded-[1.8rem] bg-primary px-6 py-8 text-primary-foreground sm:px-10 sm:py-10 md:grid-cols-[1.1fr_0.9fr] md:items-end lg:px-14 lg:py-14">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-primary-foreground/65">ПРОСТО. СВЕЖО. С ЛЮБОВЬЮ.</p>
          <h2 className="font-display mt-3 max-w-xl text-4xl leading-tight font-medium tracking-[-0.035em] sm:text-5xl">{context.settings.aboutTitle}</h2>
        </div>
        <div className="grid gap-4 text-sm leading-6 text-primary-foreground/80 sm:grid-cols-2 md:gap-5">
          <p className="flex gap-3"><Leaf className="mt-1 shrink-0" aria-hidden="true" /><span>{context.settings.aboutText}</span></p>
          <p className="flex gap-3"><HeartHandshake className="mt-1 shrink-0" aria-hidden="true" /><span>Собираем каждый заказ после подтверждения.</span></p>
          <p className="flex gap-3"><Clock3 className="mt-1 shrink-0" aria-hidden="true" /><span>Никаких заготовок на весь день — только свежая сборка.</span></p>
          <p className="flex gap-3"><Check className="mt-1 shrink-0" aria-hidden="true" /><span>Честно рассказываем состав и вес каждого блюда.</span></p>
        </div>
      </div>
    </section>
  ))

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: restaurantJsonLd }} />
      <StoreHero banner={banner} settings={context.settings} delivery={context.delivery} status={status} />
      {!context.databaseReady && <div className="mx-auto max-w-[1440px] px-4 pt-6 sm:px-6 lg:px-10"><DatabaseNotice /></div>}
      {context.databaseReady && <div id="menu">{context.homeSections.filter((section) => section.isActive).sort((a, b) => a.sortOrder - b.sortOrder).map((section) => sections.get(section.key) ?? null)}</div>}
      <section className="mx-auto max-w-[1440px] px-4 pb-14 sm:px-6 lg:px-10">
        <div className="flex flex-col gap-4 border-t border-border/70 pt-6 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs text-muted-foreground">Собираем вручную. Доставляем с заботой.</p>
          <Button nativeButton={false} render={<Link href="/catalog" />} variant="ghost" className="w-fit rounded-full">Открыть меню <ArrowRight data-icon="inline-end" aria-hidden="true" /></Button>
        </div>
      </section>
    </>
  )
}

function SectionHeading({ eyebrow, title, href, linkLabel }: { eyebrow: string; title: string; href: string; linkLabel: string }) {
  return (
    <div className="flex items-end justify-between gap-4">
      <div>
        <p className="text-[10px] font-semibold uppercase tracking-[0.21em] text-store-accent">{eyebrow}</p>
        <h2 className="font-display mt-2 text-3xl font-medium tracking-[-0.03em] sm:text-4xl">{title}</h2>
      </div>
      <Link href={href} className="hidden items-center gap-2 pb-1 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground sm:flex">{linkLabel}<ArrowRight aria-hidden="true" /></Link>
    </div>
  )
}
