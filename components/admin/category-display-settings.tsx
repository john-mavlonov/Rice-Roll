"use client"

import { useState } from "react"
import { Settings2, X } from "lucide-react"
import { saveCategoryDisplaySettingsAction } from "@/app/admin/actions"
import { isSafeGridCssValue } from "@/lib/category-grid"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { Field, FieldDescription, FieldGroup, FieldLabel, FieldLegend, FieldSet } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"

type CategoryShape = "rectangle" | "square"

const previewCategories = ["Роллы", "Сеты", "Напитки", "Десерты", "Закуски", "Комбо"]
const fallbackGridTemplateRows = "repeat(1, minmax(0, 1fr))"
const fallbackGridAutoColumns = "min(80vw, 24rem)"

export function CategoryDisplaySettings({
  initialGridTemplateRows,
  initialGridAutoColumns,
  initialShape,
}: {
  initialGridTemplateRows: string
  initialGridAutoColumns: string
  initialShape: string
}) {
  const [shape, setShape] = useState<CategoryShape>(initialShape === "square" ? "square" : "rectangle")
  const [gridTemplateRows, setGridTemplateRows] = useState(initialGridTemplateRows)
  const [gridAutoColumns, setGridAutoColumns] = useState(initialGridAutoColumns)
  const rowsValid = isSafeGridCssValue(gridTemplateRows) && (typeof CSS === "undefined" || CSS.supports("grid-template-rows", gridTemplateRows))
  const columnsValid = isSafeGridCssValue(gridAutoColumns) && (typeof CSS === "undefined" || CSS.supports("grid-auto-columns", gridAutoColumns))
  const canSave = rowsValid && columnsValid

  return (
    <Dialog>
      <DialogTrigger render={<Button type="button" variant="outline" size="icon-lg" aria-label="Настройки категорий на главной" className="size-10 rounded-full" />}>
        <Settings2 aria-hidden="true" />
      </DialogTrigger>
      <DialogContent showCloseButton={false} className="sm:max-w-xl">
        <DialogHeader className="relative pr-9">
          <DialogTitle className="text-lg">Настройки категорий</DialogTitle>
          <DialogDescription className="leading-relaxed">
            Изменяйте параметры CSS-сетки и сразу проверяйте, как категории будут располагаться на главной странице.
          </DialogDescription>
          <DialogClose render={<Button type="button" variant="ghost" size="icon-sm" aria-label="Закрыть настройки" className="absolute right-0 top-0" />}>
            <X aria-hidden="true" />
          </DialogClose>
        </DialogHeader>
        <form action={saveCategoryDisplaySettingsAction} className="flex flex-col gap-5">
          <input type="hidden" name="homeCategoryShape" value={shape} />
          <FieldGroup>
            <Field data-invalid={!rowsValid}>
              <FieldLabel htmlFor="home-category-grid-rows">grid-template-rows</FieldLabel>
              <Input
                id="home-category-grid-rows"
                name="homeCategoryGridTemplateRows"
                value={gridTemplateRows}
                onChange={(event) => setGridTemplateRows(event.target.value)}
                aria-invalid={!rowsValid}
                autoComplete="off"
                required
                maxLength={160}
                className="font-mono text-sm"
              />
              <FieldDescription>
                {rowsValid ? "Например: repeat(2, minmax(0, 1fr))." : "Введите корректное значение CSS для grid-template-rows."}
              </FieldDescription>
            </Field>
            <Field data-invalid={!columnsValid}>
              <FieldLabel htmlFor="home-category-grid-columns">grid-auto-columns</FieldLabel>
              <Input
                id="home-category-grid-columns"
                name="homeCategoryGridAutoColumns"
                value={gridAutoColumns}
                onChange={(event) => setGridAutoColumns(event.target.value)}
                aria-invalid={!columnsValid}
                autoComplete="off"
                required
                maxLength={160}
                className="font-mono text-sm"
              />
              <FieldDescription>
                {columnsValid ? "Например: min(72vw, 18rem)." : "Введите корректное значение CSS для grid-auto-columns."}
              </FieldDescription>
            </Field>
          </FieldGroup>
          <FieldSet className="gap-2">
            <FieldLegend variant="label" className="mb-0">Форма карточек</FieldLegend>
            <ToggleGroup
              aria-label="Форма карточек категорий"
              value={[shape]}
              onValueChange={(value) => {
                const selected = value[0]
                if (selected === "rectangle" || selected === "square") setShape(selected)
              }}
              variant="outline"
              size="sm"
              spacing={1}
              className="w-full"
            >
              <ToggleGroupItem value="rectangle" className="flex-1 gap-2 px-2" aria-label="Прямоугольные карточки">
                <span aria-hidden="true" className="h-3 w-5 rounded-sm border border-current" />
                <span>Прямоугольные</span>
              </ToggleGroupItem>
              <ToggleGroupItem value="square" className="flex-1 gap-2 px-2" aria-label="Квадратные карточки">
                <span aria-hidden="true" className="size-3 rounded-sm border border-current" />
                <span>Квадратные</span>
              </ToggleGroupItem>
            </ToggleGroup>
            <FieldDescription>Эта настройка определяет пропорции карточек внутри выбранной ширины столбца.</FieldDescription>
          </FieldSet>
          <section aria-label="Предпросмотр расположения категорий" className="flex flex-col gap-2">
            <p className="text-sm font-medium">Предпросмотр</p>
            <div
              className="grid h-44 grid-flow-col gap-2 overflow-x-auto overscroll-x-contain rounded-2xl border border-border bg-muted/40 p-2"
              style={{
                gridTemplateRows: rowsValid ? gridTemplateRows : fallbackGridTemplateRows,
                gridAutoColumns: columnsValid ? gridAutoColumns : fallbackGridAutoColumns,
              }}
            >
              {previewCategories.map((category) => (
                <div key={category} className="flex min-h-0 items-end rounded-xl border border-border bg-card p-3 text-sm font-medium text-card-foreground">
                  {category}
                </div>
              ))}
            </div>
            {!canSave ? <p className="text-sm text-destructive" role="status">Предпросмотр использует последнее допустимое значение; исправьте CSS, чтобы сохранить настройки.</p> : null}
          </section>
          <Button type="submit" className="rounded-full" disabled={!canSave}>Сохранить</Button>
        </form>
      </DialogContent>
    </Dialog>
  )
}
