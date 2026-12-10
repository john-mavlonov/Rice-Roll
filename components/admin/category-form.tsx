"use client"

import { useState, useTransition } from "react"
import { useSearchParams } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { ImageUrlField } from "@/components/admin/image-fields"
import { saveCategoryAction } from "@/app/admin/actions"

type CategoryData = { id: string; name: string; description: string | null; imageUrl: string | null; sortOrder: number; isActive: boolean }

function preserveListQuery(params: URLSearchParams) {
  const kept = new URLSearchParams()
  for (const key of ["q", "sort", "page", "perPage"]) {
    const value = params.get(key)
    if (value) kept.set(key, value)
  }
  return kept.toString()
}

export function CategoryForm({ category }: { category?: CategoryData }) {
  const searchParams = useSearchParams()
  const [uploading, setUploading] = useState(false)
  const [saving, startSave] = useTransition()
  const fieldId = category?.id ?? "new"
  const returnQuery = preserveListQuery(searchParams)

  return (
    <form
      data-upload-blocked={uploading}
      data-saving={saving}
      onSubmit={(event) => {
        event.preventDefault()
        if (uploading || saving) return
        const data = new FormData(event.currentTarget)
        startSave(async () => {
          await saveCategoryAction(data)
        })
      }}
      className="space-y-4"
    >
      <input type="hidden" name="id" value={category?.id ?? ""} />
      <input type="hidden" name="returnQuery" value={returnQuery} />
      <div><Label htmlFor={`category-name-${fieldId}`}>Название</Label><Input id={`category-name-${fieldId}`} name="name" required minLength={2} maxLength={80} defaultValue={category?.name ?? ""} className="mt-2" placeholder="Фирменные роллы" /></div>
      <div><Label htmlFor={`category-description-${fieldId}`}>Описание</Label><Textarea id={`category-description-${fieldId}`} name="description" maxLength={1000} defaultValue={category?.description ?? ""} className="mt-2 min-h-20" placeholder="Коротко о категории" /></div>
      <div><Label htmlFor={`category-order-${fieldId}`}>Порядок показа</Label><Input id={`category-order-${fieldId}`} name="sortOrder" type="number" min={0} max={10000} defaultValue={category?.sortOrder ?? 0} className="mt-2" /></div>
      <label className="flex items-center gap-2 text-xs"><input type="checkbox" name="isActive" defaultChecked={category?.isActive ?? true} className="accent-[var(--store-primary)]" />Показывать в меню</label>
      <div><Label>Фото категории</Label><div className="mt-2"><ImageUrlField name="imageUrl" initialUrl={category?.imageUrl ?? ""} label={category?.name ?? "Фото категории"} onPendingChange={setUploading} /></div></div>
      <Button type="submit" disabled={uploading || saving} className="rounded-full">
        {saving ? "Сохраняем…" : uploading ? "Дождитесь загрузки фото…" : category ? "Сохранить категорию" : "Создать категорию"}
      </Button>
    </form>
  )
}
