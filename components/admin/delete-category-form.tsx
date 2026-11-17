"use client"

import { useRef, useState, type FormEvent } from "react"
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

export function DeleteCategoryForm({ categoryId, categoryName, productCount, categories }: DeleteCategoryFormProps) {
  const formRef = useRef<HTMLFormElement>(null)
  const skipConfirmation = useRef(false)
  const [isOpen, setIsOpen] = useState(false)
  const [targetCategoryId, setTargetCategoryId] = useState("")
  const targetCategorySelectId = `category-transfer-${categoryId}`
  const canDelete = productCount === 0 || categories.length > 0

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    if (skipConfirmation.current) {
      skipConfirmation.current = false
      return
    }

    event.preventDefault()
    setIsOpen(true)
  }

  function confirmSubmission() {
    if (!canDelete || (productCount > 0 && !targetCategoryId)) return
    if (!formRef.current) return

    skipConfirmation.current = true
    setIsOpen(false)
    formRef.current.requestSubmit()
  }

  return (
    <>
      <form ref={formRef} action={deleteCategoryAction} onSubmit={handleSubmit}>
        <input type="hidden" name="id" value={categoryId} />
        <input type="hidden" name="targetCategoryId" value={targetCategoryId} />
        <Button type="submit" variant="ghost" size="icon-sm" aria-label={`Удалить категорию ${categoryName}`} title={`Удалить категорию ${categoryName}`} className="text-destructive hover:text-destructive">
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
              <Select value={targetCategoryId} onValueChange={(value) => setTargetCategoryId(value ?? "")}>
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
            <AlertDialogAction type="button" variant="destructive" disabled={!canDelete || (productCount > 0 && !targetCategoryId)} onClick={confirmSubmission}>
              Удалить категорию
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}
