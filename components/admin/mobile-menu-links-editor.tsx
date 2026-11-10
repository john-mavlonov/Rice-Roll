"use client"

import { useState, type ChangeEvent } from "react"
import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react"
import { SvgMaskIcon } from "@/components/svg-mask-icon"
import { CONTACT_WIDGET_SVG_MAX_BYTES, sanitizeContactWidgetSvg } from "@/lib/contact-widget"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { parseMobileMenuLinks, type StoreNavigationLink } from "@/lib/navigation-links"

function createLinkId() {
  return globalThis.crypto?.randomUUID?.() ?? `menu-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`
}

export function MobileMenuLinksEditor({ initialValue }: { initialValue: string }) {
  const [links, setLinks] = useState(() => parseMobileMenuLinks(initialValue))
  const [iconErrors, setIconErrors] = useState<Record<string, string>>({})

  const updateLink = (id: string, patch: Partial<StoreNavigationLink>) => {
    setLinks((current) => current.map((link) => link.id === id ? { ...link, ...patch } : link))
  }

  const handleIconUpload = async (id: string, event: ChangeEvent<HTMLInputElement>) => {
    const input = event.currentTarget
    const file = input.files?.[0]
    if (!file) return

    let error = ""
    let sanitizedSvg: string | null = null
    if (!file.size || file.size > CONTACT_WIDGET_SVG_MAX_BYTES || (file.type !== "image/svg+xml" && !file.name.toLowerCase().endsWith(".svg"))) {
      error = "Выберите SVG-файл размером не более 24 КБ."
    } else {
      try {
        sanitizedSvg = sanitizeContactWidgetSvg(await file.text())
        if (!sanitizedSvg) error = "Не удалось прочитать SVG. Используйте файл с простыми векторными фигурами."
      } catch {
        error = "Не удалось прочитать SVG-файл."
      }
    }

    if (error || !sanitizedSvg) {
      input.setCustomValidity(error || "Некорректный SVG-файл.")
      input.value = ""
      setIconErrors((current) => ({ ...current, [id]: error || "Некорректный SVG-файл." }))
      return
    }

    input.setCustomValidity("")
    updateLink(id, { iconSvg: sanitizedSvg })
    setIconErrors((current) => ({ ...current, [id]: "" }))
  }

  const moveLink = (index: number, direction: -1 | 1) => {
    setLinks((current) => {
      const target = index + direction
      if (target < 0 || target >= current.length) return current
      const reordered = [...current]
      ;[reordered[index], reordered[target]] = [reordered[target], reordered[index]]
      return reordered
    })
  }

  return (
    <div className="flex flex-col gap-4">
      <input type="hidden" name="mobileMenuLinks" value={JSON.stringify(links)} />
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <p className="max-w-2xl text-xs leading-5 text-muted-foreground">Ссылки появятся в меню телефона и в верхней навигации на планшетах и компьютерах. SVG-иконки отображаются только на телефоне и автоматически подстраиваются под цвет текста. Можно добавить до восьми ссылок.</p>
        <Button type="button" variant="outline" size="sm" disabled={links.length >= 8} onClick={() => setLinks((current) => current.length >= 8 ? current : [...current, { id: createLinkId(), label: "Новая ссылка", href: "/catalog", iconSvg: "" }])}>
          <Plus data-icon="inline-start" /> Добавить ссылку
        </Button>
      </div>

      <div className="grid gap-3">
        {links.map((link, index) => (
          <fieldset key={link.id} className="grid min-w-0 gap-3 rounded-xl border border-border/70 p-3 sm:grid-cols-[1fr_auto] sm:items-end sm:p-4">
            <legend className="sr-only">Ссылка мобильного меню {index + 1}</legend>
            <div className="grid min-w-0 gap-3 sm:grid-cols-2">
              <div className="min-w-0"><Label htmlFor={`mobile-link-label-${link.id}`}>Название кнопки</Label><Input id={`mobile-link-label-${link.id}`} required maxLength={40} value={link.label} onChange={(event) => updateLink(link.id, { label: event.target.value })} className="mt-1.5" /></div>
              <div className="min-w-0"><Label htmlFor={`mobile-link-href-${link.id}`}>Ссылка</Label><Input id={`mobile-link-href-${link.id}`} required maxLength={2048} value={link.href} onChange={(event) => updateLink(link.id, { href: event.target.value })} className="mt-1.5" placeholder="/catalog или https://example.com" /></div>
              <div className="min-w-0">
                <Label htmlFor={`mobile-link-icon-${link.id}`}>SVG-иконка</Label>
                <Input id={`mobile-link-icon-${link.id}`} type="file" accept=".svg,image/svg+xml" onChange={(event) => { void handleIconUpload(link.id, event) }} className="mt-1.5" />
                {iconErrors[link.id] && <p className="mt-1.5 text-xs text-destructive">{iconErrors[link.id]}</p>}
                {link.iconSvg ? (
                  <div className="mt-2 flex items-center gap-2 text-foreground">
                    <SvgMaskIcon svg={link.iconSvg} className="size-5" />
                    <span className="text-xs text-muted-foreground">Иконка будет в цвете текста.</span>
                    <Button type="button" variant="ghost" size="sm" onClick={() => updateLink(link.id, { iconSvg: "" })}>Убрать</Button>
                  </div>
                ) : <p className="mt-1.5 text-xs text-muted-foreground">Файл до 24 КБ. На планшете и компьютере ссылка будет без иконки.</p>}
              </div>
            </div>
            <div className="flex items-center gap-1 sm:justify-end">
              <Button type="button" variant="ghost" size="icon-sm" aria-label={`Переместить ссылку ${index + 1} выше`} disabled={index === 0} onClick={() => moveLink(index, -1)}><ArrowUp aria-hidden="true" /></Button>
              <Button type="button" variant="ghost" size="icon-sm" aria-label={`Переместить ссылку ${index + 1} ниже`} disabled={index === links.length - 1} onClick={() => moveLink(index, 1)}><ArrowDown aria-hidden="true" /></Button>
              <Button type="button" variant="ghost" size="icon-sm" aria-label={`Удалить ссылку ${index + 1}`} onClick={() => setLinks((current) => current.filter((item) => item.id !== link.id))} className="text-destructive hover:text-destructive"><Trash2 aria-hidden="true" /></Button>
            </div>
          </fieldset>
        ))}
        {!links.length && <p className="rounded-xl border border-dashed border-border px-4 py-5 text-sm text-muted-foreground">Ссылок пока нет. После добавления они появятся в меню телефона и в верхней навигации.</p>}
      </div>
    </div>
  )
}
