"use client"

import Image from "next/image"
import { useState } from "react"
import { ArrowUpRight, Settings2, X } from "lucide-react"
import { cn } from "cn"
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
import { Field, FieldContent, FieldDescription, FieldGroup, FieldLabel, FieldLegend, FieldSet } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Switch } from "@/components/ui/switch"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"

type CategoryShape = "rectangle" | "square"
type CategoryDisplayMode = "horizontal" | "vertical"
type PreviewCategory = { id: string; name: string; description: string | null; imageUrl: string | null }

const fallbackPreviewCategories: PreviewCategory[] = ["Роллы", "Сеты", "Напитки", "Десерты", "Закуски", "Комбо"].map((name) => ({
  id: name,
  name,
  description: null,
  imageUrl: null,
}))
const fallbackGridTemplateRows = "repeat(1, minmax(0, 1fr))"
const fallbackGridAutoColumns = "min(80vw, 24rem)"

export function CategoryDisplaySettings({
  initialLayoutMode,
  initialGridTemplateRows,
  initialGridAutoColumns,
  initialShape,
  initialShowText,
  initialShowArrow,
  initialHoverAnimation,
  previewCategories,
}: {
  initialLayoutMode: string
  initialGridTemplateRows: string
  initialGridAutoColumns: string
  initialShape: string
  initialShowText: boolean
  initialShowArrow: boolean
  initialHoverAnimation: boolean
  previewCategories: PreviewCategory[]
}) {
  const [layoutMode, setLayoutMode] = useState<CategoryDisplayMode>(initialLayoutMode === "vertical" ? "vertical" : "horizontal")
  const [shape, setShape] = useState<CategoryShape>(initialShape === "square" ? "square" : "rectangle")
  const [gridTemplateRows, setGridTemplateRows] = useState(initialGridTemplateRows)
  const [gridAutoColumns, setGridAutoColumns] = useState(initialGridAutoColumns)
  const [showText, setShowText] = useState(initialShowText)
  const [showArrow, setShowArrow] = useState(initialShowArrow)
  const [hoverAnimation, setHoverAnimation] = useState(initialHoverAnimation)
  const rowsValid = isSafeGridCssValue(gridTemplateRows) && (typeof CSS === "undefined" || CSS.supports("grid-template-rows", gridTemplateRows))
  const columnsValid = isSafeGridCssValue(gridAutoColumns) && (typeof CSS === "undefined" || CSS.supports("grid-auto-columns", gridAutoColumns))
  const canSave = layoutMode === "vertical" || (rowsValid && columnsValid)
  const categories = previewCategories.length ? previewCategories : fallbackPreviewCategories
  const previewMotion = hoverAnimation
    ? "transition duration-300 hover:-translate-y-1 hover:shadow-lg active:-translate-y-0.5 motion-reduce:transition-none motion-reduce:hover:translate-y-0 motion-reduce:active:translate-y-0"
    : ""

  return (
    <Dialog>
      <DialogTrigger render={<Button type="button" variant="outline" size="icon-lg" aria-label="Настройки категорий на главной" className="size-10 rounded-full" />}>
        <Settings2 aria-hidden="true" />
      </DialogTrigger>
      <DialogContent showCloseButton={false} className="flex max-h-[calc(100dvh-1rem)] w-[calc(100%-1rem)] max-w-none flex-col overflow-hidden p-0 sm:max-w-2xl">
        <DialogHeader className="relative shrink-0 border-b border-border px-5 py-4 pr-12 sm:px-6">
          <DialogTitle className="text-lg">Настройки категорий</DialogTitle>
          <DialogDescription className="leading-relaxed">
            Настройте карточки на главной и проверьте результат здесь же.
          </DialogDescription>
          <DialogClose render={<Button type="button" variant="ghost" size="icon-sm" aria-label="Закрыть настройки" className="absolute right-4 top-4" />}>
            <X aria-hidden="true" />
          </DialogClose>
        </DialogHeader>
        <form action={saveCategoryDisplaySettingsAction} className="flex min-h-0 flex-1 flex-col">
          <input type="hidden" name="homeCategoryDisplayMode" value={layoutMode} />
          <input type="hidden" name="homeCategoryShape" value={shape} />
          <div className="min-h-0 flex-1 overflow-y-auto">
            <div className="grid gap-6 px-5 py-5 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] sm:px-6">
              <div className="flex min-w-0 flex-col gap-5">
                <FieldSet className="gap-2">
                  <FieldLegend variant="label" className="mb-0">Способ показа</FieldLegend>
                  <ToggleGroup
                    aria-label="Способ показа категорий"
                    value={[layoutMode]}
                    onValueChange={(value) => {
                      const selected = value[0]
                      if (selected === "horizontal" || selected === "vertical") setLayoutMode(selected)
                    }}
                    variant="outline"
                    size="sm"
                    spacing={1}
                    className="w-full"
                  >
                    <ToggleGroupItem value="horizontal" className="flex-1 px-2 text-xs sm:text-sm">Горизонтально</ToggleGroupItem>
                    <ToggleGroupItem value="vertical" className="flex-1 px-2 text-xs sm:text-sm">Вертикально</ToggleGroupItem>
                  </ToggleGroup>
                  <FieldDescription>
                    {layoutMode === "horizontal"
                      ? "Категории можно листать влево и вправо. Настройте число рядов и ширину карточек."
                      : "Все категории идут сеткой вниз и прокручиваются вместе со страницей."}
                  </FieldDescription>
                </FieldSet>

                {layoutMode === "horizontal" ? (
                  <FieldGroup className="gap-4">
                    <Field data-invalid={!rowsValid}>
                      <FieldLabel htmlFor="home-category-grid-rows">Число рядов · grid-template-rows</FieldLabel>
                      <Input
                        id="home-category-grid-rows"
                        name="homeCategoryGridTemplateRows"
                        value={gridTemplateRows}
                        onChange={(event) => setGridTemplateRows(event.target.value)}
                        aria-invalid={!rowsValid}
                        autoComplete="off"
                        required
                        maxLength={160}
                        className="min-w-0 font-mono text-sm"
                      />
                      <FieldDescription>
                        {rowsValid ? "Например: repeat(2, minmax(0, 1fr))." : "Введите корректное значение CSS для grid-template-rows."}
                      </FieldDescription>
                    </Field>
                    <Field data-invalid={!columnsValid}>
                      <FieldLabel htmlFor="home-category-grid-columns">Ширина карточки · grid-auto-columns</FieldLabel>
                      <Input
                        id="home-category-grid-columns"
                        name="homeCategoryGridAutoColumns"
                        value={gridAutoColumns}
                        onChange={(event) => setGridAutoColumns(event.target.value)}
                        aria-invalid={!columnsValid}
                        autoComplete="off"
                        required
                        maxLength={160}
                        className="min-w-0 font-mono text-sm"
                      />
                      <FieldDescription>
                        {columnsValid ? "Например: min(72vw, 18rem)." : "Введите корректное значение CSS для grid-auto-columns."}
                      </FieldDescription>
                    </Field>
                  </FieldGroup>
                ) : (
                  <>
                    <input type="hidden" name="homeCategoryGridTemplateRows" value={gridTemplateRows} />
                    <input type="hidden" name="homeCategoryGridAutoColumns" value={gridAutoColumns} />
                  </>
                )}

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
                    <ToggleGroupItem value="rectangle" className="flex-1 gap-2 px-2 text-xs sm:text-sm" aria-label="Прямоугольные карточки">
                      <span aria-hidden="true" className="h-3 w-5 shrink-0 rounded-sm border border-current" />
                      <span>Прямоугольные</span>
                    </ToggleGroupItem>
                    <ToggleGroupItem value="square" className="flex-1 gap-2 px-2 text-xs sm:text-sm" aria-label="Квадратные карточки">
                      <span aria-hidden="true" className="size-3 shrink-0 rounded-sm border border-current" />
                      <span>Квадратные</span>
                    </ToggleGroupItem>
                  </ToggleGroup>
                  <FieldDescription>Пропорции карточек внутри выбранной ширины столбца.</FieldDescription>
                </FieldSet>

                <FieldSet className="gap-2">
                  <FieldLegend variant="label" className="mb-0">Элементы карточки</FieldLegend>
                  <FieldGroup className="gap-2">
                    <Field orientation="horizontal" className="items-center justify-between rounded-xl border border-border/70 px-3 py-2.5">
                      <FieldContent>
                        <FieldLabel htmlFor="home-category-show-text">Название и описание</FieldLabel>
                        <FieldDescription className="text-xs">Текст поверх фотографии.</FieldDescription>
                      </FieldContent>
                      <Switch id="home-category-show-text" name="homeCategoryShowText" value="true" uncheckedValue="false" checked={showText} onCheckedChange={setShowText} />
                    </Field>
                    <Field orientation="horizontal" className="items-center justify-between rounded-xl border border-border/70 px-3 py-2.5">
                      <FieldContent>
                        <FieldLabel htmlFor="home-category-show-arrow">Стрелка перехода</FieldLabel>
                        <FieldDescription className="text-xs">Иконка «перейти» в углу карточки.</FieldDescription>
                      </FieldContent>
                      <Switch id="home-category-show-arrow" name="homeCategoryShowArrow" value="true" uncheckedValue="false" checked={showArrow} onCheckedChange={setShowArrow} />
                    </Field>
                    <Field orientation="horizontal" className="items-center justify-between rounded-xl border border-border/70 px-3 py-2.5">
                      <FieldContent>
                        <FieldLabel htmlFor="home-category-hover-animation">Анимация карточки</FieldLabel>
                        <FieldDescription className="text-xs">Подъём при наведении или нажатии.</FieldDescription>
                      </FieldContent>
                      <Switch id="home-category-hover-animation" name="homeCategoryHoverAnimation" value="true" uncheckedValue="false" checked={hoverAnimation} onCheckedChange={setHoverAnimation} />
                    </Field>
                  </FieldGroup>
                </FieldSet>
              </div>

              <section aria-label="Предпросмотр категорий" className="flex min-w-0 flex-col gap-2">
                <div className="flex items-center justify-between gap-3">
                  <p className="text-sm font-medium">Предпросмотр</p>
                  <span className="text-xs text-muted-foreground">Как на главной</span>
                </div>
                <div
                  data-category-shape={shape}
                  data-category-display={layoutMode}
                  className={cn(
                    "grid h-52 gap-2 rounded-2xl border border-border bg-muted/40 p-2",
                    layoutMode === "horizontal"
                      ? "grid-flow-col snap-x snap-mandatory overflow-x-auto overscroll-x-contain overflow-y-hidden [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
                      : "grid-flow-row overflow-x-hidden overflow-y-auto overscroll-y-contain",
                  )}
                  style={layoutMode === "horizontal"
                    ? {
                        gridTemplateRows: rowsValid ? gridTemplateRows : fallbackGridTemplateRows,
                        gridAutoColumns: columnsValid ? gridAutoColumns : fallbackGridAutoColumns,
                      }
                    : { gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 9rem), 1fr))" }}
                >
                  {categories.map((category) => (
                    <div key={category.id} className={cn("home-category-card group relative flex min-w-0 items-end overflow-hidden rounded-xl bg-secondary", layoutMode === "horizontal" && "snap-start", previewMotion)}>
                      {category.imageUrl ? <Image src={category.imageUrl} alt="" fill sizes="288px" className={cn("object-cover", hoverAnimation && "transition-transform duration-700 group-hover:scale-105 group-active:scale-[1.02] motion-reduce:transition-none")} /> : null}
                      {(showText || showArrow) ? <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/15 to-transparent" /> : null}
                      {(showText || showArrow) ? (
                        <div className="relative mt-auto flex w-full items-end justify-between gap-2 p-3 text-white">
                          {showText ? <div className="min-w-0"><h3 className="text-sm font-medium leading-tight">{category.name}</h3>{category.description ? <p className="mt-1 line-clamp-2 text-[10px] leading-4 text-white/75">{category.description}</p> : null}</div> : null}
                          {showArrow ? <span className="flex size-7 shrink-0 items-center justify-center rounded-full border border-white/50"><ArrowUpRight aria-hidden="true" className="size-4" /></span> : null}
                        </div>
                      ) : null}
                    </div>
                  ))}
                </div>
              </section>
            </div>
          </div>
          <div className="shrink-0 border-t border-border px-5 py-4 sm:px-6">
            {layoutMode === "horizontal" && !canSave ? <p className="mb-3 text-sm text-destructive" role="status">Предпросмотр использует последнее допустимое значение; исправьте CSS, чтобы сохранить настройки.</p> : null}
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <DialogClose render={<Button type="button" variant="outline" className="rounded-full">Отмена</Button>} />
              <Button type="submit" className="rounded-full sm:min-w-32" disabled={!canSave}>Сохранить</Button>
            </div>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
