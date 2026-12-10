"use client"

import { useRef, useState, useTransition, type FormEvent } from "react"
import { useSearchParams } from "next/navigation"
import { Trash2 } from "lucide-react"
import { deleteCategoryAction } from "@/app/admin/actions"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"

type CategoryOption = { id: string; name: string }

type DeleteCategoryFormProps = {
  categoryId: string
  categoryName: string
  productCount: number
  categories: CategoryOption[]
}

function preserveListQuery(params: URLSearchParams) {
  const kept = new URLSearchParams()
  for (const key of ["q", "sort", "page", "perPage"]) {
    const value = params.get(key)
    if (value) kept.set(key, value)
  }
  return kept.toString()
}

export function DeleteCategoryForm({ categoryId, categoryName, productCount, categories }: DeleteCategoryFormProps) {
  const searchParams = useSearchParams()
  const formRef = useRef<HTMLFormElement>(null)
  const [isOpen, setIsOpen] = useState(false)
  const [targetCategoryId, setTargetCategoryId] = useState("")
  const [pending, startDelete] = useTransition()
  const targetCategorySelectId = `category-transfer-${categoryId}`
  const canDelete = productCount === 0 || categories.length > 0
  const returnQuery = preserveListQuery(searchParams)
  const selectItems = categories.map((category) => ({ value: category.id, label: category.name }))

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (pending) return
    setIsOpen(true)
  }

  function confirmSubmission() {
    if (pending || !canDelete || (productCount > 0 && !targetCategoryId) || !formRef.current) return
    const data = new FormData(formRef.current)
    setIsOpen(false)
    startDelete(async () => {
      await deleteCategoryAction(data)
    })
  }

  return (
    <>
      <form ref={formRef} onSubmit={handleSubmit}>
        <input type="hidden" name="id" value={categoryId} />
        <input type="hidden" name="targetCategoryId" value={targetCategoryId} />
        <input type="hidden" name="returnQuery" value={returnQuery} />
        <Button type="submit" disabled={pending} variant="ghost" size="icon-sm" aria-label={`Удалить категорию ${categoryName}`} title={`Удалить категорию ${categoryName}`} className="text-destructive hover:text-destructive">
          <Trash2 aria-hidden="true" />
        </Button>
      </form>
      <AlertDialog open={isOpen} onOpenChange={setIsOpen}>
        <AlertDialogContent size="sm" className="gap-5">
          <AlertDialogHeader className="place-items-start text-left">
            <AlertDialogTitle className="text-pretty">Удалить категорию «{categoryName}»?</AlertDialogTitle>
            <AlertDialogDescription>
              {productCount > 0
                ? categories.length > 0
                  ? `В категории товаров: ${productCount}. Выберите раздел для переноса перед удалением.`
                  : `В категории товаров: ${productCount}. Сначала создайте другой раздел для переноса.`
                : "Категория будет удалена из меню. Это действие нельзя отменить."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          {productCount > 0 && categories.length > 0 ? (
            <div className="grid gap-2">
              <Label htmlFor={targetCategorySelectId}>Перенести товары в категорию</Label>
              <Select items={selectItems} value={targetCategoryId} onValueChange={(value) => setTargetCategoryId(value ?? "")}>
                <SelectTrigger id={targetCategorySelectId} className="w-full" aria-label="Категория для переноса товаров">
                  <SelectValue placeholder="Выберите категорию" />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    {categories.map((category) => (
                      <SelectItem key={category.id} value={category.id}>{category.name}</SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
            </div>
          ) : null}
          {productCount > 0 && categories.length === 0 ? (
            <p className="text-sm leading-relaxed text-muted-foreground">Сначала создайте другую категорию: товары нельзя оставить без раздела.</p>
          ) : null}
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => setIsOpen(false)}>Отмена</AlertDialogCancel>
            <AlertDialogAction type="button" variant="destructive" disabled={pending || !canDelete || (productCount > 0 && !targetCategoryId)} onClick={confirmSubmission}>
              Удалить категорию
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}
