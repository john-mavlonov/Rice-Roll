import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { ImageUrlField } from "@/components/admin/image-fields"
import { saveBannerAction } from "@/app/admin/actions"

type BannerData = { id: string; title: string; description: string; buttonText: string; href: string; imageUrl: string; imageAlt: string; isActive: boolean; sortOrder: number }

export function BannerForm({ banner }: { banner?: BannerData }) {
  const formId = banner?.id ?? "new"
  return (
    <form action={saveBannerAction} className="space-y-4">
      <input type="hidden" name="id" value={banner?.id ?? ""} />
      <div className="grid gap-4 md:grid-cols-2">
        <div><Label htmlFor={`banner-title-${formId}`}>Заголовок</Label><Input id={`banner-title-${formId}`} name="title" required minLength={2} maxLength={160} defaultValue={banner?.title ?? ""} className="mt-2" /></div>
        <div><Label htmlFor={`banner-button-${formId}`}>Текст кнопки</Label><Input id={`banner-button-${formId}`} name="buttonText" maxLength={60} defaultValue={banner?.buttonText ?? "Смотреть меню"} className="mt-2" /></div>
        <div className="md:col-span-2"><Label htmlFor={`banner-description-${formId}`}>Описание</Label><Textarea id={`banner-description-${formId}`} name="description" maxLength={360} defaultValue={banner?.description ?? ""} className="mt-2 min-h-20" /></div>
        <div><Label htmlFor={`banner-href-${formId}`}>Внутренняя ссылка</Label><Input id={`banner-href-${formId}`} name="href" required defaultValue={banner?.href ?? "/catalog"} className="mt-2" placeholder="/catalog" /></div>
        <div><Label htmlFor={`banner-order-${formId}`}>Порядок показа</Label><Input id={`banner-order-${formId}`} name="sortOrder" type="number" min={0} max={10000} defaultValue={banner?.sortOrder ?? 0} className="mt-2" /></div>
      </div>
      <label className="flex items-center gap-2 text-xs"><input type="checkbox" name="isActive" defaultChecked={banner?.isActive ?? true} className="accent-[var(--store-primary)]" />Показывать на главной</label>
      <div><Label>Изображение баннера</Label><div className="mt-2"><ImageUrlField name="imageUrl" initialUrl={banner?.imageUrl ?? ""} label={banner?.imageAlt ?? banner?.title ?? "Изображение баннера"} /></div></div>
      <div><Label htmlFor={`banner-alt-${formId}`}>Описание изображения для скринридеров</Label><Input id={`banner-alt-${formId}`} name="imageAlt" maxLength={180} defaultValue={banner?.imageAlt ?? ""} className="mt-2" /></div>
      <Button type="submit" className="rounded-full">{banner ? "Сохранить баннер" : "Добавить баннер"}</Button>
    </form>
  )
}
