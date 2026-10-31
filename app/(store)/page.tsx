import type { Metadata } from "next"
import Link from "next/link"
import { ArrowRight, Check, Clock3, HeartHandshake, Leaf, MapPin, PackageCheck, Truck } from "lucide-react"
import { Button } from "@/components/ui/button"
import { CategoryCard } from "@/components/shop/category-card"
import { ProductGrid } from "@/components/shop/product-grid"
import { StoreHero } from "@/components/shop/store-hero"
import { DatabaseNotice } from "@/components/shop/database-notice"
import { getStoreContext, getPublicCategories, getProductsByFlag, type PublicDeliverySettings } from "@/lib/storefront"
import { getRestaurantStatus } from "@/lib/schedule"
import { DEFAULT_BANNER } from "@/lib/site-config"

export const dynamic = "force-dynamic"
export const metadata: Metadata = {
  title: "Роллы и сеты NAMI",
  description: "Выберите любимые роллы или откройте новый вкус. Собираем вручную после вашего заказа.",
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
      <section id="categories" key="categories" className="mx-auto max-w-[1440px] px-4 py-10 sm:px-6 sm:py-16 lg:px-10 lg:py-20">
        <SectionHeading eyebrow="НАЙДИТЕ СВОЁ" title={sectionLabel("categories", "С чего начнём?")} href="/catalog" linkLabel="Всё меню" />
        <div className="mt-7 grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">
          {categoryResult.categories.map((category) => <CategoryCard key={category.id} category={category} />)}
        </div>
      </section>
    ))
  }
  if (popular.products.length) {
    sections.set("popular", (
      <section id="popular" key="popular" className="mx-auto max-w-[1440px] px-4 py-10 sm:px-6 sm:py-16 lg:px-10 lg:py-20">
        <SectionHeading eyebrow="ПРОВЕРЕНО ВРЕМЕНЕМ" title={sectionLabel("popular", "Часто выбирают")} href="/catalog?sort=popular" linkLabel="Смотреть все" />
        <div className="mt-7"><ProductGrid products={popular.products} /></div>
      </section>
    ))
  }
  if (fresh.products.length) {
    sections.set("new", (
      <section id="new" key="new" className="bg-secondary/55">
        <div className="mx-auto max-w-[1440px] px-4 py-12 sm:px-6 sm:py-16 lg:px-10 lg:py-20">
          <SectionHeading eyebrow="НОВОЕ В МЕНЮ" title={sectionLabel("new", "Вкус с характером")} href="/catalog?sort=new" linkLabel="Все новинки" />
          <div className="mt-7"><ProductGrid products={fresh.products} /></div>
        </div>
      </section>
    ))
  }
  if (promotions.products.length) {
    sections.set("promotions", (
      <section id="promotions" key="promotions" className="mx-auto max-w-[1440px] px-4 py-10 sm:px-6 sm:py-16 lg:px-10 lg:py-20">
        <SectionHeading eyebrow="СЕЙЧАС ОСОБЕННО ВЫГОДНО" title={sectionLabel("promotions", "Хороший повод")} href="/catalog?sort=offers" linkLabel="Все предложения" />
        <div className="mt-7"><ProductGrid products={promotions.products} /></div>
      </section>
    ))
  }
  sections.set("about", (
    <section id="about" key="about" className="mx-auto max-w-[1440px] px-4 pb-14 pt-5 sm:px-6 sm:pb-20 lg:px-10">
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
      <StoreHero banner={banner} settings={context.settings} delivery={context.delivery} status={status} geocoderConfigured={context.geocoderConfigured} />
      {context.databaseReady && <StoreBenefits delivery={context.delivery} geocoderConfigured={context.geocoderConfigured} />}
      {!context.databaseReady && <div className="mx-auto max-w-[1440px] px-4 pt-6 sm:px-6 lg:px-10"><DatabaseNotice /></div>}
      {context.databaseReady && <div id="menu">{context.homeSections.filter((section) => section.isActive).sort((a, b) => a.sortOrder - b.sortOrder).map((section) => sections.get(section.key) ?? null)}</div>}
      <section className="mx-auto max-w-[1440px] px-4 pb-14 sm:px-6 lg:px-10">
        <div className="flex flex-col gap-4 border-t border-border/70 pt-6 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs text-muted-foreground">Собираем вручную. Показываем состав и вес.</p>
          <Button nativeButton={false} render={<Link href="/catalog" />} variant="ghost" className="w-fit rounded-full">Открыть меню <ArrowRight data-icon="inline-end" aria-hidden="true" /></Button>
        </div>
      </section>
    </>
  )
}

function StoreBenefits({ delivery, geocoderConfigured }: { delivery: PublicDeliverySettings; geocoderConfigured: boolean }) {
  const deliveryAvailable = delivery.deliveryEnabled && geocoderConfigured
  const serviceTitle = deliveryAvailable
    ? delivery.pickupEnabled ? "Доставка и самовывоз" : "Доставка по адресу"
    : delivery.pickupEnabled ? "Удобный самовывоз" : "Условия заказа"
  const serviceDescription = deliveryAvailable
    ? "Условия увидите при оформлении"
    : delivery.pickupEnabled ? "Выберите при оформлении" : "Варианты в карточке заказа"

  const benefits = [
    { icon: Leaf, title: "Собираем под заказ", description: "Готовим после подтверждения" },
    { icon: PackageCheck, title: "Понятный состав", description: "Ингредиенты и вес в меню" },
    { icon: deliveryAvailable ? Truck : MapPin, title: serviceTitle, description: serviceDescription },
  ]

  return (
    <section aria-label="Преимущества NAMI" className="mx-auto max-w-[1440px] px-4 pt-3 sm:px-6 lg:px-10">
      <div className="grid grid-cols-3 overflow-hidden rounded-2xl border border-border/70 bg-card shadow-sm">
        {benefits.map(({ icon: Icon, title, description }) => (
          <div key={title} className="flex flex-col items-center gap-1.5 border-r border-border/70 px-2 py-3 text-center last:border-r-0 sm:flex-row sm:gap-3 sm:px-5 sm:py-4 sm:text-left">
            <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-secondary text-secondary-foreground sm:size-10"><Icon className="size-4 sm:size-[18px]" aria-hidden="true" /></span>
            <div>
              <p className="text-[9px] leading-tight font-semibold sm:text-sm">{title}</p>
              <p className="mt-1 hidden text-xs leading-relaxed text-muted-foreground sm:block">{description}</p>
            </div>
          </div>
        ))}
      </div>
    </section>
  )
}

function SectionHeading({ eyebrow, title, href, linkLabel }: { eyebrow: string; title: string; href: string; linkLabel: string }) {
  return (
    <div className="flex items-end justify-between gap-4">
      <div>
        <p className="text-[10px] font-semibold uppercase tracking-[0.21em] text-foreground">{eyebrow}</p>
        <h2 className="font-display mt-2 text-3xl font-medium tracking-[-0.03em] sm:text-4xl">{title}</h2>
      </div>
      <Link href={href} className="inline-flex shrink-0 items-center gap-1.5 pb-1 text-[11px] font-medium text-muted-foreground transition-colors hover:text-foreground sm:gap-2 sm:text-xs">{linkLabel}<ArrowRight className="size-3.5 sm:size-4" aria-hidden="true" /></Link>
    </div>
  )
}
