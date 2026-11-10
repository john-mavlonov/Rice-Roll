"use client"

import { useState } from "react"
import { Settings2, X } from "lucide-react"
import { saveCategoryDisplaySettingsAction } from "@/app/admin/actions"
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
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"

type CategoryShape = "rectangle" | "square"

export function CategoryDisplaySettings({ initialRows, initialShape }: { initialRows: number; initialShape: string }) {
  const [shape, setShape] = useState<CategoryShape>(initialShape === "square" ? "square" : "rectangle")

  return (
    <Dialog>
      <DialogTrigger render={<Button type="button" variant="outline" size="icon-lg" aria-label="Настройки категорий на главной" className="size-10 rounded-full" />}>
        <Settings2 aria-hidden="true" />
      </DialogTrigger>
      <DialogContent showCloseButton={false} className="sm:max-w-md">
        <DialogHeader className="relative pr-9">
          <DialogTitle className="text-lg">Настройки категорий</DialogTitle>
          <DialogDescription className="leading-relaxed">
            Выберите количество рядов и форму карточек. На главной остальные категории доступны при горизонтальной прокрутке.
          </DialogDescription>
          <DialogClose render={<Button type="button" variant="ghost" size="icon-sm" aria-label="Закрыть настройки" className="absolute right-0 top-0" />}>
            <X aria-hidden="true" />
          </DialogClose>
        </DialogHeader>
        <form action={saveCategoryDisplaySettingsAction} className="flex flex-col gap-5">
          <input type="hidden" name="homeCategoryShape" value={shape} />
          <FieldGroup>
            <Field>
              <FieldLabel htmlFor="home-category-rows">Количество рядов</FieldLabel>
              <select
                id="home-category-rows"
                name="homeCategoryRows"
                defaultValue={String(initialRows)}
                required
                className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                <option value="1">1 ряд</option>
                <option value="2">2 ряда</option>
                <option value="3">3 ряда</option>
              </select>
              <FieldDescription>Настройка применяется к блоку категорий на главной странице.</FieldDescription>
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
            <FieldDescription>Пропорции карточек адаптируются под ширину экрана.</FieldDescription>
          </FieldSet>
          <Button type="submit" className="rounded-full">Сохранить</Button>
        </form>
      </DialogContent>
    </Dialog>
  )
}
