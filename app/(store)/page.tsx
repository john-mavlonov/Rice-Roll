// Тип метаданных страницы
import type { Metadata } from "next"
// Ссылки между страницами
import Link from "next/link"
// Иконка перехода к разделу
import { ArrowRight, Check, Clock3, HeartHandshake, Leaf } from "lucide-react"
// Карточки категорий с выбранным способом показа
import { CategoryDisplay } from "@/components/shop/category-card"
// Сетка карточек товаров
import { ProductGrid } from "@/components/shop/product-grid"
// Большой баннер главной
import { StoreHero } from "@/components/shop/store-hero"
// Уведомление о том, что база не настроена
import { DatabaseNotice } from "@/components/shop/database-notice"
// Загрузка данных витрины
import { getStoreContext, getPublicCategories, getProductsByFlag } from "@/lib/storefront"
// Баннер по умолчанию
import { DEFAULT_BANNER } from "@/lib/site-config"

// Страница всегда строится заново
export const dynamic = "force-dynamic"
// Заголовок и описание для браузера и поисковиков
export async function generateMetadata(): Promise<Metadata> {
  const { settings } = await getStoreContext()
  return {
    title: "Роллы и сеты",
    description: `${settings.name}: меню роллов, суши и сетов для заказа.`,
  }
}

// Главная страница магазина
export default async function HomePage() {
  // Параллельно загружаем все данные: настройки, категории и три подборки товаров
  const [context, categoryResult, popular, fresh, promotions] = await Promise.all([
    getStoreContext(),
    getPublicCategories(),
    // Популярные
    getProductsByFlag("isPopular", 4),
    // Новинки
    getProductsByFlag("isNew", 4),
    // Акции
    getProductsByFlag("isPromotion", 4),
  ])
  // Активные баннеры в порядке из админки или баннер по умолчанию
  const banners = context.banners.length ? context.banners : [DEFAULT_BANNER]
  // Адрес сайта без завершающего "/"
  const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/$/, "")
  // Структурированные данные о ресторане для поисковиков (schema.org)
  const restaurantJsonLd = JSON.stringify({
    "@context": "https://schema.org",
    "@type": "SushiRestaurant",
    name: context.settings.name,
    description: `${context.settings.name}: суши, роллы и сеты для заказа.`,
    image: banners.map((item) => `${siteUrl}${item.imageUrl}`),
    url: siteUrl,
    servesCuisine: ["Japanese", "Sushi"],
    telephone: context.settings.phone || undefined,
    address: context.settings.address ? { "@type": "PostalAddress", streetAddress: context.settings.address } : undefined,
    // Экранируем "<", чтобы в данных нельзя было закрыть тег script
  }).replace(/</g, "\\u003c")
  // Название секции из настроек или запасное
  const sectionLabel = (key: string, fallback: string) => context.homeSections.find((section) => section.key === key)?.label || fallback
  // Настроенные верхний и нижний отступы секции
  const sectionSpacing = (key: string) => {
    const section = context.homeSections.find((item) => item.key === key)
    return { paddingBlockStart: section?.spacingBefore ?? 24, paddingBlockEnd: section?.spacingAfter ?? 24 }
  }

  // Все секции главной по ключам; порядок задаёт админка
  const sections = new Map<string, React.ReactNode>()
  // Секция категорий
  if (categoryResult.categories.length) {
    sections.set("categories", (
      <section id="categories" key="categories" className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-10" style={sectionSpacing("categories")}>
        <SectionHeading eyebrow="НАЙДИТЕ СВОЁ" title={sectionLabel("categories", "С чего начнём?")} href="/catalog" linkLabel="Всё меню" />
        <CategoryDisplay categories={categoryResult.categories} displayMode={context.settings.homeCategoryDisplayMode === "vertical" ? "vertical" : "horizontal"} gridTemplateRows={context.settings.homeCategoryGridTemplateRows} gridAutoColumns={context.settings.homeCategoryGridAutoColumns} shape={context.settings.homeCategoryShape === "square" ? "square" : "rectangle"} showText={context.settings.homeCategoryShowText} showArrow={context.settings.homeCategoryShowArrow} hoverAnimation={context.settings.homeCategoryHoverAnimation} />
      </section>
    ))
  }
  // Секция популярных товаров
  if (popular.products.length) {
    sections.set("popular", (
      <section id="popular" key="popular" className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-10" style={sectionSpacing("popular")}>
        <SectionHeading eyebrow="ПРОВЕРЕНО ВРЕМЕНЕМ" title={sectionLabel("popular", "Часто выбирают")} href="/catalog?sort=popular" linkLabel="Смотреть все" />
        <div className="mt-7"><ProductGrid products={popular.products} /></div>
      </section>
    ))
  }
  // Секция новинок на подкрашенном фоне
  if (fresh.products.length) {
    sections.set("new", (
      <section id="new" key="new" className="bg-secondary text-secondary-foreground" style={sectionSpacing("new")}>
        <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-10">
          <SectionHeading eyebrow="НОВОЕ В МЕНЮ" title={sectionLabel("new", "Вкус с характером")} href="/catalog?sort=new" linkLabel="Все новинки" />
          <div className="mt-7"><ProductGrid products={fresh.products} /></div>
        </div>
      </section>
    ))
  }
  // Секция специальных предложений
  if (promotions.products.length) {
    sections.set("promotions", (
      <section id="promotions" key="promotions" className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-10" style={sectionSpacing("promotions")}>
        <SectionHeading eyebrow="СЕЙЧАС ОСОБЕННО ВЫГОДНО" title={sectionLabel("promotions", "Хороший повод")} href="/catalog?sort=offers" linkLabel="Все предложения" />
        <div className="mt-7"><ProductGrid products={promotions.products} /></div>
      </section>
    ))
  }
  // Секция «О нас» на цветной плашке
  sections.set("about", (
    <section id="about" key="about" className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-10" style={sectionSpacing("about")}>
      <div className="grid gap-8 rounded-[1.8rem] bg-primary px-6 py-8 text-primary-foreground sm:px-10 sm:py-10 md:grid-cols-[1.1fr_0.9fr] md:items-end lg:px-14 lg:py-14">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-primary-foreground/65">ПРОСТО. СВЕЖО. С ЛЮБОВЬЮ.</p>
          <h2 className="font-display mt-3 max-w-xl text-4xl leading-tight font-medium tracking-[-0.035em] sm:text-5xl">{context.settings.aboutTitle}</h2>
        </div>
        {/* Четыре короткие тезиса с иконками */}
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
      {/* Скрытые данные о ресторане для поисковиков */}
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: restaurantJsonLd }} />
      {/* Адаптивный баннер без текстового блока */}
      <StoreHero banners={banners} defaultTheme={context.settings.defaultTheme} />
      {/* Подсказка, если база не настроена */}
      {!context.databaseReady && <div className="mx-auto max-w-[1440px] px-4 pt-6 sm:px-6 lg:px-10"><DatabaseNotice /></div>}
      {/* Секции главной: только активные, в порядке из админки */}
      {context.databaseReady && <div id="menu">{context.homeSections.filter((section) => section.isActive).sort((a, b) => a.sortOrder - b.sortOrder).map((section) => sections.get(section.key) ?? null)}</div>}
    </>
  )
}

// Заголовок секции со ссылкой «Смотреть все»
function SectionHeading({ eyebrow, title, href, linkLabel }: { eyebrow: string; title: string; href: string; linkLabel: string }) {
  return (
    <div className="flex items-end justify-between gap-4">
      <div>
        {/* Маленькая надпись над заголовком */}
        <p className="text-[10px] font-semibold uppercase tracking-[0.21em] text-foreground">{eyebrow}</p>
        <h2 className="font-display mt-2 text-3xl font-medium tracking-[-0.03em] sm:text-4xl">{title}</h2>
      </div>
      {/* Ссылка на полный список */}
      <Link href={href} className="inline-flex shrink-0 items-center gap-1.5 pb-1 text-[11px] font-medium text-muted-foreground transition-colors hover:text-foreground sm:gap-2 sm:text-xs">{linkLabel}<ArrowRight className="size-3.5 sm:size-4" aria-hidden="true" /></Link>
    </div>
  )
}
