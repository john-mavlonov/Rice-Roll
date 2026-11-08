// Ссылки между страницами
import Link from "next/link"
// Оптимизированные изображения
import Image from "next/image"
// Иконки: стрелка, почта, метка, телефон
import { ArrowUpRight, Mail, MapPin, Phone } from "lucide-react"
// Тип настроек магазина
import type { PublicStoreSettings } from "@/lib/storefront"
import { getTwoGisSearchUrl } from "@/lib/map-links"

// Страница, ссылку на которую показываем в подвале
type FooterPage = { slug: string; title: string }

// Общий стиль ссылок подвала
const linkClass = "w-fit text-sm text-primary-foreground/80 transition-colors hover:text-store-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-store-accent"

// Подвал сайта: название, меню, страницы, контакты и соцсети
export function SiteFooter({ settings, pages }: { settings: PublicStoreSettings; pages: FooterPage[] }) {
  // Соцсети; без ссылки пункт отбрасывается
  const socials = [
    { label: "Instagram", href: settings.instagramUrl },
    { label: "ВКонтакте", href: settings.vkUrl },
    { label: "Telegram", href: settings.telegramUrl },
    { label: "WhatsApp", href: settings.whatsappUrl },
    { label: "YouTube", href: settings.youtubeUrl },
  ].filter((item): item is { label: string; href: string } => Boolean(item.href))

  return (
    <footer className="relative overflow-hidden bg-[var(--footer-bg,var(--primary))] text-[var(--footer-fg,var(--primary-foreground))]">
      <div className="mx-auto max-w-[1440px] px-5 pt-14 sm:px-8 lg:px-12 lg:pt-20">
        {/* Верхняя часть: крупное название и слоган */}
        <div className="flex flex-col gap-8 border-b border-primary-foreground/15 pb-10 lg:flex-row lg:items-end lg:justify-between">
          <Link href="/" className="inline-flex items-center gap-4" aria-label={`${settings.name} — на главную`}>
            {/* Логотип показываем, только если он задан */}
            {settings.logoUrl ? <Image src={settings.logoUrl} alt="" width={64} height={64} className="size-14 rounded-full object-cover ring-1 ring-primary-foreground/25 sm:size-16" /> : null}
            <span className="flex min-w-0 flex-col">
              <span className="font-display text-5xl font-semibold leading-none tracking-[0.08em] sm:text-6xl lg:text-7xl">{settings.name}</span>
              {settings.brandSubtitle && <span className="mt-2 text-[8px] font-medium uppercase tracking-[0.18em] text-primary-foreground/65 sm:text-[9px] sm:tracking-[0.22em]">{settings.brandSubtitle}</span>}
            </span>
          </Link>
          {settings.tagline && <p className="max-w-md text-pretty text-sm leading-6 text-primary-foreground/75 lg:text-right">{settings.tagline}</p>}
        </div>

        {/* Колонки: меню, о компании, контакты, соцсети */}
        <div className="grid gap-10 py-10 sm:grid-cols-2 lg:grid-cols-4">
          <nav aria-label="Меню витрины" className="flex flex-col gap-3">
            <p className="text-[10px] font-semibold tracking-[0.22em] text-primary-foreground/55">МЕНЮ</p>
            <Link className={linkClass} href="/catalog">Все блюда</Link>
            <Link className={linkClass} href="/favorites">Избранное</Link>
            <Link className={linkClass} href="/history">История заказов</Link>
          </nav>

          {/* Информационные страницы из админки */}
          {pages.length > 0 && (
            <nav aria-label="О компании" className="flex flex-col gap-3">
              <p className="text-[10px] font-semibold tracking-[0.22em] text-primary-foreground/55">О КОМПАНИИ</p>
              {pages.map((page) => <Link key={page.slug} className={linkClass} href={`/${page.slug}`}>{page.title}</Link>)}
            </nav>
          )}

          {/* Контакты: показываем, только если заполнено хотя бы одно поле */}
          {(settings.phone || settings.email || settings.address) && (
            <div className="flex flex-col gap-3">
              <p className="text-[10px] font-semibold tracking-[0.22em] text-primary-foreground/55">КОНТАКТЫ</p>
              {settings.phone && <a className={`${linkClass} inline-flex items-center gap-2`} href={`tel:${settings.phone}`}><Phone aria-hidden="true" />{settings.phone}</a>}
              {settings.email && <a className={`${linkClass} inline-flex items-center gap-2 break-all`} href={`mailto:${settings.email}`}><Mail aria-hidden="true" />{settings.email}</a>}
              {settings.address && <a href={getTwoGisSearchUrl(settings.address)} target="_blank" rel="noopener noreferrer" aria-label={`Открыть адрес ресторана в 2ГИС: ${settings.address}`} className={`${linkClass} inline-flex items-start gap-2`}><MapPin aria-hidden="true" className="mt-0.5 shrink-0" />{settings.address}</a>}
            </div>
          )}

          {/* Соцсети открываются в новой вкладке */}
          {socials.length > 0 && (
            <div className="flex flex-col gap-3">
              <p className="text-[10px] font-semibold tracking-[0.22em] text-primary-foreground/55">МЫ В СЕТИ</p>
              <div className="flex flex-wrap gap-2">
                {socials.map((item) => (
                  <a key={item.label} href={item.href} target="_blank" rel="noreferrer noopener" className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-primary-foreground/25 px-4 text-xs transition-colors hover:border-store-accent hover:bg-store-accent hover:text-accent-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-store-accent">
                    {item.label}<ArrowUpRight aria-hidden="true" />
                  </a>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Нижняя полоса: авторские права и примечание */}
      <div className="border-t border-primary-foreground/15">
        <div className="mx-auto flex max-w-[1440px] flex-col gap-2 px-5 py-5 text-[11px] text-primary-foreground/65 sm:flex-row sm:items-center sm:justify-between sm:px-8 lg:px-12">
          <span>© {new Date().getFullYear()} {settings.name}. Все права защищены.</span>
          {settings.footerNote && <span className="text-pretty">{settings.footerNote}</span>}
        </div>
      </div>
    </footer>
  )
}
