"use client"

import Image from "next/image"
import { useState } from "react"
import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { DEFAULT_BANNER_CTA_SETTINGS, parseBannerCtaSettings, type BannerCtaButton, type BannerCtaSettings } from "@/lib/banner-cta"

type PreviewSize = "desktop" | "tablet" | "mobile"

function createButtonId() {
  return globalThis.crypto?.randomUUID?.() ?? `cta-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`
}

export function BannerCtaEditor({ initialSettings, imageUrl, tabletImageUrl, mobileImageUrl, overlayColor, overlayOpacity }: {
  initialSettings: string
  imageUrl: string
  tabletImageUrl: string
  mobileImageUrl: string
  overlayColor: string
  overlayOpacity: number
}) {
  const [settings, setSettings] = useState(() => parseBannerCtaSettings(initialSettings))
  const [previewSize, setPreviewSize] = useState<PreviewSize>("desktop")

  const updateButton = (id: string, patch: Partial<BannerCtaButton>) => {
    setSettings((current) => ({ ...current, buttons: current.buttons.map((button) => button.id === id ? { ...button, ...patch } : button) }))
  }

  const moveButton = (index: number, direction: -1 | 1) => {
    setSettings((current) => {
      const target = index + direction
      if (target < 0 || target >= current.buttons.length) return current
      const buttons = [...current.buttons]
      ;[buttons[index], buttons[target]] = [buttons[target], buttons[index]]
      return { ...current, buttons }
    })
  }

  const addButton = () => {
    setSettings((current) => current.buttons.length >= 6 ? current : ({
      ...current,
      buttons: [...current.buttons, {
        id: createButtonId(),
        label: "Подробнее",
        href: "/catalog",
        backgroundColor: "#183b32",
        textColor: "#ffffff",
      }],
    }))
  }

  const justify = { left: "flex-start", center: "center", right: "flex-end" }[settings.horizontalAlignment]
  const align = { top: "flex-start", center: "center", bottom: "flex-end" }[settings.verticalPosition]
  const previewImageUrl = previewSize === "mobile" ? mobileImageUrl || imageUrl : previewSize === "tablet" ? tabletImageUrl || imageUrl : imageUrl
  const previewClass = previewSize === "mobile"
    ? "relative mx-auto aspect-[4/5] w-full max-w-72 overflow-hidden rounded-2xl bg-muted"
    : previewSize === "tablet"
      ? "relative mx-auto aspect-video w-full max-w-3xl overflow-hidden rounded-2xl bg-muted"
      : "relative aspect-[2.35/1] w-full overflow-hidden rounded-2xl bg-muted"

  return (
    <section className="flex flex-col gap-5 rounded-2xl border border-border/70 bg-background p-4 sm:p-5" aria-labelledby="banner-cta-title">
      <input type="hidden" name="ctaSettings" value={JSON.stringify(settings)} />
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">КНОПКИ НА БАННЕРЕ</p>
          <h3 id="banner-cta-title" className="mt-1 text-base font-semibold">Группа действий</h3>
          <p className="mt-1 max-w-2xl text-xs leading-5 text-muted-foreground">Добавьте до шести кнопок, настройте их порядок, цвета и положение. На узком экране ряд автоматически переносится, а длинные подписи не выходят за баннер.</p>
        </div>
        <Button type="button" variant="outline" size="sm" disabled={settings.buttons.length >= 6} onClick={addButton}>
          <Plus data-icon="inline-start" /> Добавить кнопку
        </Button>
      </div>

      <div className="grid gap-3">
        {settings.buttons.map((button, index) => (
          <fieldset key={button.id} className="grid min-w-0 gap-3 rounded-xl border border-border/70 p-3 sm:grid-cols-[1fr_auto] sm:items-start sm:p-4">
            <legend className="sr-only">Кнопка {index + 1}</legend>
            <div className="grid min-w-0 gap-3 sm:grid-cols-2">
              <div className="min-w-0">
                <Label htmlFor={`cta-label-${button.id}`}>Текст кнопки</Label>
                <Input id={`cta-label-${button.id}`} maxLength={48} required value={button.label} onChange={(event) => updateButton(button.id, { label: event.target.value })} className="mt-1.5" />
              </div>
              <div className="min-w-0">
                <Label htmlFor={`cta-href-${button.id}`}>Ссылка</Label>
                <Input id={`cta-href-${button.id}`} maxLength={2048} required value={button.href} onChange={(event) => updateButton(button.id, { href: event.target.value })} className="mt-1.5" placeholder="/catalog или https://example.com" />
              </div>
              <div className="flex items-center gap-3">
                <Label htmlFor={`cta-bg-${button.id}`} className="text-xs">Фон</Label>
                <Input id={`cta-bg-${button.id}`} type="color" value={button.backgroundColor} onChange={(event) => updateButton(button.id, { backgroundColor: event.target.value })} className="h-9 w-16 p-1" />
                <span className="font-mono text-[11px] text-muted-foreground">{button.backgroundColor}</span>
              </div>
              <div className="flex items-center gap-3">
                <Label htmlFor={`cta-text-${button.id}`} className="text-xs">Текст</Label>
                <Input id={`cta-text-${button.id}`} type="color" value={button.textColor} onChange={(event) => updateButton(button.id, { textColor: event.target.value })} className="h-9 w-16 p-1" />
                <span className="font-mono text-[11px] text-muted-foreground">{button.textColor}</span>
              </div>
            </div>
            <div className="flex items-center gap-1 sm:justify-end">
              <Button type="button" variant="ghost" size="icon-sm" aria-label={`Переместить кнопку ${index + 1} выше`} disabled={index === 0} onClick={() => moveButton(index, -1)}><ArrowUp aria-hidden="true" /></Button>
              <Button type="button" variant="ghost" size="icon-sm" aria-label={`Переместить кнопку ${index + 1} ниже`} disabled={index === settings.buttons.length - 1} onClick={() => moveButton(index, 1)}><ArrowDown aria-hidden="true" /></Button>
              <Button type="button" variant="ghost" size="icon-sm" aria-label={`Удалить кнопку ${index + 1}`} onClick={() => setSettings((current) => ({ ...current, buttons: current.buttons.filter((item) => item.id !== button.id) }))} className="text-destructive hover:text-destructive"><Trash2 aria-hidden="true" /></Button>
            </div>
          </fieldset>
        ))}
        {!settings.buttons.length && <p className="rounded-xl border border-dashed border-border px-4 py-5 text-sm text-muted-foreground">Пока нет кнопок. Добавьте действие, чтобы посетитель мог перейти с баннера в нужный раздел.</p>}
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <Label htmlFor="cta-direction">Расположение кнопок</Label>
          <select id="cta-direction" value={settings.direction} onChange={(event) => setSettings((current) => ({ ...current, direction: event.target.value as BannerCtaSettings["direction"] }))} className="mt-1.5 h-10 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground">
            <option value="row">В ряд с переносом</option>
            <option value="column">Вертикальная группа</option>
          </select>
        </div>
        <div>
          <Label htmlFor="cta-horizontal">По горизонтали</Label>
          <select id="cta-horizontal" value={settings.horizontalAlignment} onChange={(event) => setSettings((current) => ({ ...current, horizontalAlignment: event.target.value as BannerCtaSettings["horizontalAlignment"] }))} className="mt-1.5 h-10 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground">
            <option value="left">Слева</option><option value="center">По центру</option><option value="right">Справа</option>
          </select>
        </div>
        <div>
          <Label htmlFor="cta-vertical">По вертикали</Label>
          <select id="cta-vertical" value={settings.verticalPosition} onChange={(event) => setSettings((current) => ({ ...current, verticalPosition: event.target.value as BannerCtaSettings["verticalPosition"] }))} className="mt-1.5 h-10 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground">
            <option value="top">Сверху</option><option value="center">По центру</option><option value="bottom">Снизу</option>
          </select>
        </div>
        <div>
          <Label htmlFor="cta-gap">Интервал в группе</Label>
          <select id="cta-gap" value={settings.gap} onChange={(event) => setSettings((current) => ({ ...current, gap: Number(event.target.value) }))} className="mt-1.5 h-10 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground">
            {[0, 8, 12, 16, 24, 32].map((gap) => <option key={gap} value={gap}>{gap} px</option>)}
          </select>
        </div>
      </div>

      <div className="flex flex-col gap-3 border-t border-border/70 pt-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h4 className="text-sm font-semibold">Предпросмотр</h4>
            <p className="mt-1 text-xs text-muted-foreground">Проверьте группу на широком и телефонном формате.</p>
          </div>
          <div>
            <Label htmlFor="cta-preview-size">Устройство</Label>
            <select id="cta-preview-size" value={previewSize} onChange={(event) => setPreviewSize(event.target.value as PreviewSize)} className="mt-1 h-9 rounded-lg border border-input bg-background px-3 text-xs text-foreground">
              <option value="desktop">Компьютер</option><option value="tablet">Планшет</option><option value="mobile">Телефон</option>
            </select>
          </div>
        </div>
        <div className={previewClass}>
          {previewImageUrl ? <Image src={previewImageUrl} alt="" fill sizes="(max-width: 640px) 100vw, 720px" className="object-cover" /> : <div className="absolute inset-0 flex items-center justify-center bg-secondary text-secondary-foreground"><span className="px-4 text-center text-sm">Предпросмотр изображения появится после его загрузки</span></div>}
          <div aria-hidden="true" className="absolute inset-0" style={{ backgroundColor: overlayColor, opacity: overlayOpacity / 100 }} />
          <div className="absolute inset-0 flex flex-col p-4 sm:p-6" style={{ justifyContent: align, alignItems: justify }}>
            <div className={`flex max-w-full ${settings.direction === "row" ? "flex-row flex-wrap" : "flex-col"}`} style={{ gap: settings.gap }}>
              {settings.buttons.map((button) => <span key={button.id} className="max-w-full rounded-full px-4 py-2 text-center text-xs font-semibold shadow-lg sm:px-5 sm:py-2.5 sm:text-sm" style={{ backgroundColor: button.backgroundColor, color: button.textColor }}>{button.label || "Текст кнопки"}</span>)}
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
