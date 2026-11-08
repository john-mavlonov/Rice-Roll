import Link from "next/link"
import { ArrowUpRight, Palette } from "lucide-react"
import { updateThemeSettingsAction } from "@/app/admin/actions"
import { AdminFeedback } from "@/components/admin/admin-feedback"
import { BrandPaletteControls } from "@/components/admin/brand-palette-controls"
import { ContactWidgetSvgControls } from "@/components/admin/contact-widget-svg-controls"
import { ImageUrlField } from "@/components/admin/image-fields"
import { ThemeAppearanceControls } from "@/components/admin/theme-appearance-controls"
import { Button } from "@/components/ui/button"
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { CONTACT_WIDGET_ICON_OPTIONS, sanitizeContactWidgetSvg } from "@/lib/contact-widget"
import { getAdminPath } from "@/lib/admin-path"
import { prisma } from "@/lib/db"
import { getStoreContext } from "@/lib/storefront"

export const dynamic = "force-dynamic"

type SearchParams = Promise<{ error?: string; saved?: string; _notice?: string }>

export default async function ThemePage({ searchParams }: { searchParams: SearchParams }) {
  const [params, context, adminPath, palettes] = await Promise.all([
    searchParams,
    getStoreContext(),
    getAdminPath(),
    prisma.brandPalette.findMany({ orderBy: { updatedAt: "desc" }, take: 24, select: { id: true, name: true, primaryColor: true, secondaryColor: true, accentColor: true } }),
  ])
  const { settings } = context
  const customContactWidgetSvg = sanitizeContactWidgetSvg(settings.contactWidgetCustomSvg ?? "")

  return (
    <div className="flex flex-col gap-7">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">ОФОРМЛЕНИЕ ВИТРИНЫ</p>
          <h1 className="font-display mt-2 text-4xl tracking-tight">Тема</h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">Логотип, цвета, фон, режим отображения иконок. Эти настройки меняют внешний вид сайта, но не затрагивают меню и заказы.</p>
        </div>
        <Link href={`${adminPath}/settings`} className="inline-flex items-center gap-2 text-xs text-muted-foreground hover:text-foreground">К настройкам магазина<ArrowUpRight aria-hidden="true" /></Link>
      </header>
      <AdminFeedback searchParams={params} />

      <form action={updateThemeSettingsAction} className="flex flex-col gap-6">
        <section className="rounded-3xl border border-border/70 bg-card p-5 sm:p-7">
          <div className="flex items-center gap-3">
            <span className="flex size-11 items-center justify-center rounded-2xl bg-secondary text-secondary-foreground"><Palette aria-hidden="true" /></span>
            <div>
              <h2 className="font-display text-2xl">Логотип и подписи</h2>
              <p className="mt-1 text-sm leading-6 text-muted-foreground">Название магазина и его заказов по-прежнему меняется в разделе «Настройки».</p>
            </div>
          </div>
          <FieldGroup className="mt-5 grid gap-5 sm:grid-cols-2">
            <Field>
              <FieldLabel htmlFor="theme-brand-subtitle">Подпись под названием</FieldLabel>
              <Input id="theme-brand-subtitle" name="brandSubtitle" maxLength={80} defaultValue={settings.brandSubtitle} placeholder="SUSHI ATELIER" />
              <FieldDescription>Показывается под названием в шапке и футере.</FieldDescription>
            </Field>
            <Field>
              <FieldLabel htmlFor="theme-tagline">Короткий слоган</FieldLabel>
              <Input id="theme-tagline" name="tagline" maxLength={180} defaultValue={settings.tagline} />
            </Field>
            <Field className="sm:col-span-2">
              <FieldLabel>Логотип</FieldLabel>
              <ImageUrlField name="logoUrl" initialUrl={settings.logoUrl ?? ""} label={`Логотип ${settings.name}`} />
            </Field>
          </FieldGroup>
        </section>

        <section className="rounded-3xl border border-border/70 bg-card p-5 sm:p-7">
          <h2 className="font-display text-2xl">Цвета и фон</h2>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">Выберите фирменную палитру и настройте светлую, тёмную темы и футер.</p>
          <div className="mt-5 flex flex-col gap-5">
            <BrandPaletteControls initialColors={{ primaryColor: settings.primaryColor, secondaryColor: settings.secondaryColor, accentColor: settings.accentColor }} palettes={palettes} />
            <ThemeAppearanceControls values={{ darkPrimaryColor: settings.darkPrimaryColor, darkSecondaryColor: settings.darkSecondaryColor, darkAccentColor: settings.darkAccentColor, lightBackgroundMode: settings.lightBackgroundMode, lightBackgroundColor: settings.lightBackgroundColor, lightBackgroundColor2: settings.lightBackgroundColor2, lightBackgroundAngle: settings.lightBackgroundAngle, darkBackgroundMode: settings.darkBackgroundMode, darkBackgroundColor: settings.darkBackgroundColor, darkBackgroundColor2: settings.darkBackgroundColor2, darkBackgroundAngle: settings.darkBackgroundAngle, footerColorLight: settings.footerColorLight, footerColorDark: settings.footerColorDark, defaultTheme: settings.defaultTheme, themeToggleEnabled: settings.themeToggleEnabled }} />
          </div>
        </section>

        <section className="rounded-3xl border border-border/70 bg-card p-5 sm:p-7">
          <h2 className="font-display text-2xl">Плавающая кнопка иконки</h2>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">Настройте кнопку внешнего чата и её значок. Ссылка должна начинаться с http:// или https://.</p>
          <div className="mt-5 flex flex-col gap-5">
            <label className="flex items-start gap-3 rounded-xl bg-secondary/40 p-4">
              <input id="contact-widget-enabled" name="contactWidgetEnabled" type="checkbox" defaultChecked={settings.contactWidgetEnabled} className="mt-1 size-4 accent-[var(--store-primary)]" />
              <span><strong className="text-sm">Показывать кнопку внизу справа</strong><span className="mt-1 block text-xs leading-5 text-muted-foreground">Откроет указанный сайт в новой вкладке; встроенного чата на сайте не будет.</span></span>
            </label>
            <FieldGroup className="grid gap-5 sm:grid-cols-2">
              <Field>
                <FieldLabel htmlFor="contact-widget-url">Ссылка на чат или контакт</FieldLabel>
                <Input id="contact-widget-url" name="contactWidgetUrl" type="url" maxLength={2048} defaultValue={settings.contactWidgetUrl} placeholder="https://t.me/…" />
                <FieldDescription>Для включённой кнопки ссылка обязательна.</FieldDescription>
              </Field>
              <Field>
                <FieldLabel htmlFor="contact-widget-icon">Встроенная иконка</FieldLabel>
                <select id="contact-widget-icon" name="contactWidgetIcon" defaultValue={settings.contactWidgetIcon} className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm">{CONTACT_WIDGET_ICON_OPTIONS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</select>
                <FieldDescription>Можно выбрать фирменный значок Telegram или другой встроенный значок.</FieldDescription>
              </Field>
              <Field className="sm:col-span-2">
                <FieldLabel htmlFor="contact-widget-label">Подпись кнопки</FieldLabel>
                <Input id="contact-widget-label" name="contactWidgetLabel" maxLength={60} defaultValue={settings.contactWidgetLabel} placeholder="Заказать через бота" />
              </Field>
            </FieldGroup>
            <ContactWidgetSvgControls initialSvg={customContactWidgetSvg} initialColor={settings.contactWidgetCustomSvgColor} initialSize={settings.contactWidgetCustomSvgSize} initialOffsetX={settings.contactWidgetCustomSvgOffsetX} initialOffsetY={settings.contactWidgetCustomSvgOffsetY} hasStoredSvg={Boolean(settings.contactWidgetCustomSvg)} />
          </div>
        </section>
        <Button type="submit" className="w-fit rounded-full">Сохранить тему</Button>
      </form>
    </div>
  )
}
