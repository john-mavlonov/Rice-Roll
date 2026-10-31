import Link from "next/link"
import Image from "next/image"
import { ArrowUpRight, AtSign, MapPin, Phone } from "lucide-react"
import type { PublicStoreSettings } from "@/lib/storefront"

export function SiteFooter({ settings }: { settings: PublicStoreSettings }) {
  return (
    <footer className="border-t border-border/70 bg-card">
      <div className="mx-auto grid max-w-[1440px] gap-10 px-5 py-12 sm:px-8 md:grid-cols-[1.35fr_0.8fr_0.9fr] lg:px-12 lg:py-16">
        <div className="max-w-sm">
          <Link href="/" className="flex items-center gap-3" aria-label={`${settings.name} — на главную`}>
            {settings.logoUrl ? <Image src={settings.logoUrl} alt="" width={48} height={48} className="size-12 rounded-full object-cover" /> : null}
            <span className="font-display text-3xl font-semibold tracking-[0.12em]">{settings.name}</span>
          </Link>
          <p className="mt-4 text-sm leading-6 text-muted-foreground">{settings.tagline}</p>
          <div className="mt-6 flex flex-wrap gap-3">
            {settings.instagramUrl && <a className="inline-flex items-center gap-2 rounded-full border border-border px-4 py-2 text-xs transition-colors hover:bg-secondary hover:text-secondary-foreground" href={settings.instagramUrl} target="_blank" rel="noreferrer"><AtSign aria-hidden="true" />Instagram<ArrowUpRight aria-hidden="true" /></a>}
            {settings.vkUrl && <a className="inline-flex items-center gap-2 rounded-full border border-border px-4 py-2 text-xs transition-colors hover:bg-secondary hover:text-secondary-foreground" href={settings.vkUrl} target="_blank" rel="noreferrer">ВКонтакте<ArrowUpRight aria-hidden="true" /></a>}
          </div>
        </div>
        <div>
          <p className="text-[10px] font-semibold tracking-[0.2em] text-muted-foreground">МЕНЮ</p>
          <div className="mt-4 flex flex-col items-start gap-3 text-sm">
            <Link className="nav-link" href="/catalog">Все блюда</Link>
            <Link className="nav-link" href="/favorites">Избранное</Link>
            <Link className="nav-link" href="/history">История заказов</Link>
          </div>
        </div>
        <div>
          <p className="text-[10px] font-semibold tracking-[0.2em] text-muted-foreground">МЫ РЯДОМ</p>
          <div className="mt-4 flex flex-col gap-3 text-sm text-muted-foreground">
            {settings.phone && <a className="flex items-center gap-2 text-foreground transition-colors hover:underline underline-offset-4" href={`tel:${settings.phone}`}><Phone aria-hidden="true" />{settings.phone}</a>}
            {settings.address && <p className="flex items-start gap-2"><MapPin aria-hidden="true" />{settings.address}</p>}
            {!settings.phone && !settings.address && <p>Адрес и телефон появятся здесь после настройки магазина.</p>}
            <p className="pt-2 text-xs">Ежедневно, по расписанию ресторана</p>
          </div>
        </div>
      </div>
      <div className="mx-auto flex max-w-[1440px] flex-col gap-2 border-t border-border/70 px-5 py-5 text-[11px] text-muted-foreground sm:flex-row sm:items-center sm:justify-between sm:px-8 lg:px-12">
        <span>© {new Date().getFullYear()} {settings.name}. Сделано с заботой.</span>
        <span>Состав блюд и цены указаны в меню</span>
      </div>
    </footer>
  )
}
