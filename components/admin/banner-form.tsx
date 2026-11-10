"use client"

import { useState } from "react"
// Кнопка
import { Button } from "@/components/ui/button"
// Поле ввода
import { Input } from "@/components/ui/input"
// Подпись к полю
import { Label } from "@/components/ui/label"
// Поле загрузки изображения
import { ImageUrlField } from "@/components/admin/image-fields"
import { BannerCtaEditor } from "@/components/admin/banner-cta-editor"
// Серверное действие: сохранение баннера
import { saveBannerAction } from "@/app/admin/actions"
// Данные баннера, которые можно редактировать
type BannerData = {
  id: string
  imageUrl: string
  tabletImageUrl: string | null
  mobileImageUrl: string | null
  ctaSettings: string
  overlayColor: string
  overlayOpacity: number
  theme: string
  isActive: boolean
  sortOrder: number
}

// Форма создания и редактирования баннера; без пропса banner — режим создания
export function BannerForm({ banner }: { banner?: BannerData }) {
  const formId = banner?.id ?? "new"
  const [imageUrl, setImageUrl] = useState(banner?.imageUrl ?? "")
  const [tabletImageUrl, setTabletImageUrl] = useState(banner?.tabletImageUrl ?? "")
  const [mobileImageUrl, setMobileImageUrl] = useState(banner?.mobileImageUrl ?? "")
  const [overlayColor, setOverlayColor] = useState(banner?.overlayColor ?? "#000000")
  const [overlayOpacity, setOverlayOpacity] = useState(banner?.overlayOpacity ?? 0)

  return (
    <form action={saveBannerAction} className="flex flex-col gap-5">
      <input type="hidden" name="id" value={banner?.id ?? ""} />

      <div className="grid gap-5 lg:grid-cols-3">
        <div>
          <Label>Изображение для компьютера <span className="text-destructive">*</span></Label>
          <div className="mt-2"><ImageUrlField name="imageUrl" initialUrl={banner?.imageUrl ?? ""} onUrlChange={setImageUrl} label="Баннер для компьютера" previewAspect="desktop" /></div>
        </div>
        <div>
          <Label>Изображение для планшета</Label>
          <div className="mt-2"><ImageUrlField name="tabletImageUrl" initialUrl={banner?.tabletImageUrl ?? ""} onUrlChange={setTabletImageUrl} label="Баннер для планшета" previewAspect="tablet" /></div>
        </div>
        <div>
          <Label>Изображение для телефона</Label>
          <div className="mt-2"><ImageUrlField name="mobileImageUrl" initialUrl={banner?.mobileImageUrl ?? ""} onUrlChange={setMobileImageUrl} label="Баннер для телефона" previewAspect="mobile" /></div>
        </div>
      </div>

      <p className="text-xs leading-relaxed text-muted-foreground">Версии для планшета и телефона необязательны: если они не загружены, используется изображение для компьютера.</p>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <Label htmlFor={`banner-overlay-color-${formId}`}>Цвет затемнения</Label>
          <Input id={`banner-overlay-color-${formId}`} name="overlayColor" type="color" value={overlayColor} onChange={(event) => setOverlayColor(event.target.value)} className="mt-2 h-11 w-20 p-1" />
        </div>
        <div>
          <Label htmlFor={`banner-overlay-opacity-${formId}`}>Затемнение, %</Label>
          <Input id={`banner-overlay-opacity-${formId}`} name="overlayOpacity" type="number" min={0} max={100} step={1} required value={overlayOpacity} onChange={(event) => setOverlayOpacity(Number(event.target.value))} className="mt-2" />
        </div>
        <div>
          <Label htmlFor={`banner-order-${formId}`}>Порядок показа</Label>
          <Input id={`banner-order-${formId}`} name="sortOrder" type="number" min={0} max={10000} required defaultValue={banner?.sortOrder ?? 0} className="mt-2" />
        </div>
        <div>
          <Label htmlFor={`banner-theme-${formId}`}>Тема показа</Label>
          <select id={`banner-theme-${formId}`} name="theme" defaultValue={banner?.theme === "LIGHT" || banner?.theme === "DARK" ? banner.theme : "BOTH"} className="mt-2 h-10 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground">
            <option value="BOTH">Светлая и тёмная</option>
            <option value="LIGHT">Только светлая</option>
            <option value="DARK">Только тёмная</option>
          </select>
        </div>
        <label className="flex items-center gap-2 self-end pb-3 text-sm">
          <input type="checkbox" name="isActive" defaultChecked={banner?.isActive ?? true} className="accent-[var(--store-primary)]" />
          Показывать на главной
        </label>
      </div>

      <BannerCtaEditor initialSettings={banner?.ctaSettings ?? "{}"} imageUrl={imageUrl} tabletImageUrl={tabletImageUrl} mobileImageUrl={mobileImageUrl} overlayColor={overlayColor} overlayOpacity={overlayOpacity} />
      <Button type="submit" className="w-fit rounded-full">{banner ? "Сохранить баннер" : "Добавить баннер"}</Button>
    </form>
  )
}
