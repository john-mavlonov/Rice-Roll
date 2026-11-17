// Кнопка
import { Button } from "@/components/ui/button"
// Поле ввода
import { Input } from "@/components/ui/input"
// Подпись к полю
import { Label } from "@/components/ui/label"
// Многострочное поле ввода
import { Textarea } from "@/components/ui/textarea"
// Поле загрузки изображения
import { ImageUrlField } from "@/components/admin/image-fields"
// Серверное действие: сохранение категории
import { saveCategoryAction } from "@/app/admin/actions"

// Данные категории, которые можно редактировать
type CategoryData = { id: string; name: string; description: string | null; imageUrl: string | null; sortOrder: number; isActive: boolean }

// Форма создания и редактирования категории; без пропса category — режим создания
export function CategoryForm({ category }: { category?: CategoryData }) {
  // Суффикс для id полей, чтобы они не повторялись на странице
  const fieldId = category?.id ?? "new"
  return (
    // Форма вызывает серверное действие сохранения
    <form action={saveCategoryAction} className="space-y-4">
      {/* Скрытый id: пустой для новой категории */}
      <input type="hidden" name="id" value={category?.id ?? ""} />
      {/* Название */}
      <div><Label htmlFor={`category-name-${fieldId}`}>Название</Label><Input id={`category-name-${fieldId}`} name="name" required minLength={2} maxLength={80} defaultValue={category?.name ?? ""} className="mt-2" placeholder="Фирменные роллы" /></div>
      {/* Описание */}
      <div><Label htmlFor={`category-description-${fieldId}`}>Описание</Label><Textarea id={`category-description-${fieldId}`} name="description" maxLength={1000} defaultValue={category?.description ?? ""} className="mt-2 min-h-20" placeholder="Коротко о категории" /></div>
      {/* Порядок показа в меню */}
      <div><Label htmlFor={`category-order-${fieldId}`}>Порядок показа</Label><Input id={`category-order-${fieldId}`} name="sortOrder" type="number" min={0} max={10000} defaultValue={category?.sortOrder ?? 0} className="mt-2" /></div>
      {/* Показывать ли категорию в меню */}
      <label className="flex items-center gap-2 text-xs"><input type="checkbox" name="isActive" defaultChecked={category?.isActive ?? true} className="accent-[var(--store-primary)]" />Показывать в меню</label>
      {/* Загрузка фото категории */}
      <div><Label>Фото категории</Label><div className="mt-2"><ImageUrlField name="imageUrl" initialUrl={category?.imageUrl ?? ""} label={category?.name ?? "Фото категории"} /></div></div>
      {/* Подпись кнопки зависит от режима */}
      <Button type="submit" className="rounded-full">{category ? "Сохранить категорию" : "Создать категорию"}</Button>
    </form>
  )
}
