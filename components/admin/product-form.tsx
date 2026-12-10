"use client"

import { useState, useTransition } from "react"
import { useSearchParams } from "next/navigation"

// Кнопка
import { Button } from "@/components/ui/button"
// Поле ввода
import { Input } from "@/components/ui/input"
// Подпись к полю
import { Label } from "@/components/ui/label"
// Многострочное поле ввода
import { Textarea } from "@/components/ui/textarea"
// Галерея фото товара
import { ImageGalleryField } from "@/components/admin/image-fields"
// Серверное действие: сохранение товара
import { saveProductAction } from "@/app/admin/actions"
// Тип данных карточки товара
import type { ProductCardData } from "@/lib/storefront"

// Вариант в списке категорий
type CategoryOption = { id: string; name: string }
type AdminProductData = ProductCardData & { excludeFromPickupDiscount?: boolean }

// Форма создания и редактирования товара; без пропса product — режим создания
export function ProductForm({ product, categories, pickupEnabled }: { pickupEnabled: boolean; product?: AdminProductData; categories: CategoryOption[] }) {
  const searchParams = useSearchParams()
  const [uploadBlocked, setUploadBlocked] = useState(false)
  const [saving, startSave] = useTransition()
  const [failure, setFailure] = useState<{ field: string; error: string } | null>(null)
  const returnQuery = (() => {
    const kept = new URLSearchParams()
    for (const key of ["q", "sort", "page", "perPage"]) {
      const value = searchParams.get(key)
      if (value) kept.set(key, value)
    }
    return kept.toString()
  })()
  return (
    // Форма вызывает серверное действие сохранения
    <form data-upload-blocked={uploadBlocked} data-saving={saving} onSubmit={event => {
      event.preventDefault()
      if (uploadBlocked || saving) return
      const form = event.currentTarget
      const data = new FormData(form)
      setFailure(null)
      startSave(async () => {
        try {
          const result = await saveProductAction(data)
          if (result) {
            setFailure(result)
            const control = form.elements.namedItem(result.field)
            if (control instanceof HTMLElement) control.focus()
          }
        } catch (error) {
          if (error && typeof error === "object" && "digest" in error && String(error.digest).startsWith("NEXT_REDIRECT")) {
            throw error
          }
          setFailure({ field: "form", error: "Не удалось сохранить товар. Обновите страницу и попробуйте ещё раз." })
        }
      })
    }} className="space-y-5">
      {/* Скрытый id: пустой для нового товара */}
      <input type="hidden" name="id" value={product?.id ?? ""} />
      <input type="hidden" name="returnQuery" value={returnQuery} />
      <div className="grid gap-4 md:grid-cols-2">
        {/* Название товара */}
        <div><Label htmlFor={`name-${product?.id ?? "new"}`}>Название</Label><Input id={`name-${product?.id ?? "new"}`} name="name" required minLength={2} maxLength={120} defaultValue={product?.name ?? ""} className="mt-2" placeholder="Например, Филадельфия классик" />{failure?.field === "name" && <p role="alert" className="text-sm text-destructive">{failure.error}</p>}</div>
        {/* Выбор категории; по умолчанию — первая в списке */}
        <div><Label htmlFor={`category-${product?.id ?? "new"}`}>Категория</Label><select id={`category-${product?.id ?? "new"}`} name="categoryId" required defaultValue={product?.categoryId ?? categories[0]?.id ?? ""} className="mt-2 h-10 w-full rounded-lg border border-input bg-background px-3 text-sm"><option value="" disabled>Выберите категорию</option>{categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}</select></div>
        {/* Короткое и полное описание, состав */}
        <div className="md:col-span-2"><Label htmlFor={`short-${product?.id ?? "new"}`}>Короткое описание</Label><Input id={`short-${product?.id ?? "new"}`} name="shortDescription" maxLength={240} defaultValue={product?.shortDescription ?? ""} className="mt-2" placeholder="Одной фразой — чем блюдо особенное" />{failure?.field === "shortDescription" && <p role="alert" className="text-sm text-destructive">{failure.error}</p>}</div>
        <div className="md:col-span-2"><Label htmlFor={`description-${product?.id ?? "new"}`}>Описание</Label><Textarea id={`description-${product?.id ?? "new"}`} name="description" required minLength={5} maxLength={5000} defaultValue={product?.description ?? ""} className="mt-2 min-h-24" placeholder="Подробное описание блюда" />{failure?.field === "description" && <p role="alert" className="text-sm text-destructive">{failure.error}</p>}</div>
        <div className="md:col-span-2"><Label htmlFor={`ingredients-${product?.id ?? "new"}`}>Состав</Label><Textarea id={`ingredients-${product?.id ?? "new"}`} name="ingredients" maxLength={2000} defaultValue={product?.ingredients ?? ""} className="mt-2 min-h-20" placeholder="Рис, лосось, сливочный сыр…" />{failure?.field === "ingredients" && <p role="alert" className="text-sm text-destructive">{failure.error}</p>}</div>
        {/* Цена и старая цена */}
        <div><Label htmlFor={`price-${product?.id ?? "new"}`}>Цена, ₽</Label><Input id={`price-${product?.id ?? "new"}`} name="price" inputMode="decimal" required defaultValue={product?.price ?? ""} className="mt-2" placeholder="690" />{failure?.field === "price" && <p role="alert" className="text-sm text-destructive">{failure.error}</p>}</div>
        <div><Label htmlFor={`old-price-${product?.id ?? "new"}`}>Старая цена, ₽</Label><Input id={`old-price-${product?.id ?? "new"}`} name="oldPrice" inputMode="decimal" defaultValue={product?.oldPrice ?? ""} className="mt-2" placeholder="790" />{failure?.field === "oldPrice" && <p role="alert" className="text-sm text-destructive">{failure.error}</p>}</div>
        {pickupEnabled && <label className="flex items-center gap-2 text-sm"><input type="hidden" name="pickupFieldPresent" value="1" /><input type="checkbox" className="accent-primary" name="excludeFromPickupDiscount" defaultChecked={product?.excludeFromPickupDiscount} />Исключить из скидки на самовывоз</label>}
        {/* Вес и количество штук */}
        <div><Label htmlFor={`weight-${product?.id ?? "new"}`}>Вес, г</Label><Input id={`weight-${product?.id ?? "new"}`} name="weightGrams" inputMode="numeric" defaultValue={product?.weightGrams ?? ""} className="mt-2" placeholder="280" />{failure?.field === "weightGrams" && <p role="alert" className="text-sm text-destructive">{failure.error}</p>}</div>
        <div><Label htmlFor={`pieces-${product?.id ?? "new"}`}>Количество штук</Label><Input id={`pieces-${product?.id ?? "new"}`} name="pieces" inputMode="numeric" defaultValue={product?.pieces ?? ""} className="mt-2" placeholder="8" />{failure?.field === "pieces" && <p role="alert" className="text-sm text-destructive">{failure.error}</p>}</div>
        {/* Статус: в меню, нет в наличии или скрыт */}
        <div><Label htmlFor={`status-${product?.id ?? "new"}`}>Статус</Label><select id={`status-${product?.id ?? "new"}`} name="status" defaultValue={product?.status ?? "ACTIVE"} className="mt-2 h-10 w-full rounded-lg border border-input bg-background px-3 text-sm"><option value="ACTIVE">В меню</option><option value="OUT_OF_STOCK">Нет в наличии</option><option value="HIDDEN">Скрыт</option></select></div>
      </div>
      {/* Метки товара: новинка, популярное, акция */}
      <fieldset className="flex flex-wrap gap-x-6 gap-y-3 rounded-2xl bg-secondary/45 p-4"><legend className="px-1 text-xs font-semibold">Метки товара</legend>
        <label className="flex items-center gap-2 text-xs"><input type="checkbox" name="isNew" defaultChecked={product?.isNew ?? false} className="accent-[var(--store-primary)]" />Новинка</label>
        <label className="flex items-center gap-2 text-xs"><input type="checkbox" name="isPopular" defaultChecked={product?.isPopular ?? false} className="accent-[var(--store-primary)]" />Популярное</label>
        <label className="flex items-center gap-2 text-xs"><input type="checkbox" name="isPromotion" defaultChecked={product?.isPromotion ?? false} className="accent-[var(--store-primary)]" />Акция</label>
      </fieldset>
      {/* Фотографии товара */}
      <div><Label>Фотографии товара</Label><div className="mt-2"><ImageGalleryField onBlocked={setUploadBlocked} initialImages={product?.images.map(({ url, alt }) => ({ url, alt })) ?? []} productName={product?.name ?? ""} /></div></div>
      {failure && ["categoryId", "images", "id", "status", "form", ""].includes(failure.field) && <p role="alert" className="text-sm text-destructive">{failure.error}</p>}
      {/* Кнопка отправки: подпись зависит от режима */}
      <div className="flex justify-end"><Button type="submit" disabled={uploadBlocked || saving} className="rounded-full">{product ? "Сохранить изменения" : "Добавить товар"}</Button></div>
    </form>
  )
}
