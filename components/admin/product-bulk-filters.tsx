"use client"

import { RotateCcw, Search } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import { Field, FieldContent, FieldDescription, FieldGroup, FieldLabel, FieldLegend, FieldSet } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import type { ProductBulkFilters } from "@/lib/product-bulk-edit-schema"

type CategoryOption = { id: string; name: string; isActive: boolean }

type ProductBulkFiltersProps = {
  categories: CategoryOption[]
  value: ProductBulkFilters
  disabled?: boolean
  loading?: boolean
  onChange: (next: ProductBulkFilters) => void
  onApply: () => void
  onReset: () => void
}

const tagOptions = [
  { value: "isNew", label: "Новинка" },
  { value: "isPopular", label: "Хит" },
  { value: "isPromotion", label: "Акция" },
] as const

const statusOptions = [
  { value: "ALL", label: "Любой статус" },
  { value: "ACTIVE", label: "В продаже" },
  { value: "OUT_OF_STOCK", label: "Нет в наличии" },
  { value: "HIDDEN", label: "Скрыт" },
] as const

export function ProductBulkFilters({ categories, value, disabled = false, loading = false, onChange, onApply, onReset }: ProductBulkFiltersProps) {
  function toggleCategory(categoryId: string, checked: boolean) {
    const next = new Set(value.categoryIds)
    if (checked) next.add(categoryId)
    else next.delete(categoryId)
    onChange({ ...value, categoryIds: [...next] })
  }

  function toggleTag(tag: ProductBulkFilters["tags"][number], checked: boolean) {
    const next = new Set(value.tags)
    if (checked) next.add(tag)
    else next.delete(tag)
    onChange({ ...value, tags: [...next] })
  }

  return (
    <Card>
      <CardHeader className="border-b border-border/70">
        <CardTitle className="font-medium">Отбор товаров</CardTitle>
        <CardDescription>Фильтры применяются совместно; при выборе нескольких меток товар должен содержать каждую из них. Поиск проверяет название, описания и состав.</CardDescription>
      </CardHeader>
      <form onSubmit={(event) => { event.preventDefault(); onApply() }}>
        <CardContent className="flex flex-col gap-5 pt-4">
          <FieldGroup className="gap-4 sm:grid sm:grid-cols-2">
            <Field>
              <FieldLabel htmlFor="bulk-product-search">Название, описание или состав</FieldLabel>
              <div className="relative">
                <Search aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                <Input
                  id="bulk-product-search"
                  type="search"
                  value={value.query}
                  onChange={(event) => onChange({ ...value, query: event.target.value })}
                  placeholder="Например, Филадельфия"
                  maxLength={100}
                  disabled={disabled}
                  className="h-10 pl-10"
                />
              </div>
            </Field>
            <Field>
              <FieldLabel htmlFor="bulk-product-status">Статус</FieldLabel>
              <Select items={statusOptions} value={value.status} onValueChange={(status) => { if (status) onChange({ ...value, status: status as ProductBulkFilters["status"] }) }} disabled={disabled}>
                <SelectTrigger id="bulk-product-status" className="h-10 w-full" aria-label="Фильтр по статусу">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    {statusOptions.map((option) => <SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>)}
                  </SelectGroup>
                </SelectContent>
              </Select>
            </Field>
          </FieldGroup>

          <FieldGroup className="gap-4 sm:grid sm:grid-cols-2">
            <Field>
              <FieldLabel htmlFor="bulk-product-min-price">Цена от, ₽</FieldLabel>
              <Input
                id="bulk-product-min-price"
                type="text"
                inputMode="decimal"
                value={value.minPrice}
                onChange={(event) => onChange({ ...value, minPrice: event.target.value })}
                placeholder="Не ниже"
                maxLength={11}
                disabled={disabled}
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="bulk-product-max-price">Цена до, ₽</FieldLabel>
              <Input
                id="bulk-product-max-price"
                type="text"
                inputMode="decimal"
                value={value.maxPrice}
                onChange={(event) => onChange({ ...value, maxPrice: event.target.value })}
                placeholder="Не выше"
                maxLength={11}
                disabled={disabled}
              />
            </Field>
          </FieldGroup>
          <p className="-mt-3 text-xs leading-relaxed text-muted-foreground">Границы диапазона включены. Оставьте поле пустым, чтобы не ограничивать цену.</p>

          <div className="grid gap-5 lg:grid-cols-2">
            <FieldSet className="min-w-0 gap-2">
              <FieldLegend variant="label" className="mb-0">Категории</FieldLegend>
              <FieldDescription>Можно отметить несколько категорий.</FieldDescription>
              <div className="grid max-h-52 gap-1 overflow-y-auto rounded-xl border border-border/70 bg-background p-2 sm:grid-cols-2">
                {categories.map((category) => (
                  <Field key={category.id} orientation="horizontal" className="min-w-0 items-center rounded-lg px-2 py-1.5 hover:bg-muted/60">
                    <Checkbox
                      id={`bulk-category-${category.id}`}
                      aria-label={`Фильтр: ${category.name}`}
                      checked={value.categoryIds.includes(category.id)}
                      onCheckedChange={(checked) => toggleCategory(category.id, checked === true)}
                      disabled={disabled}
                    />
                    <FieldContent className="min-w-0 flex-row items-center justify-between gap-2">
                      <FieldLabel htmlFor={`bulk-category-${category.id}`} className="min-w-0 cursor-pointer truncate text-sm">{category.name}</FieldLabel>
                      {!category.isActive ? <Badge variant="outline" className="shrink-0 text-[10px]">Скрыта</Badge> : null}
                    </FieldContent>
                  </Field>
                ))}
                {!categories.length ? <p className="col-span-full px-2 py-3 text-sm text-muted-foreground">Категорий пока нет.</p> : null}
              </div>
            </FieldSet>

            <FieldSet className="gap-2">
              <FieldLegend variant="label" className="mb-0">Метки</FieldLegend>
              <FieldDescription>При выборе нескольких меток будут найдены товары со всеми отмеченными метками.</FieldDescription>
              <FieldGroup className="gap-1 rounded-xl border border-border/70 bg-background p-2">
                {tagOptions.map((tag) => (
                  <Field key={tag.value} orientation="horizontal" className="items-center rounded-lg px-2 py-2 hover:bg-muted/60">
                    <Checkbox
                      id={`bulk-filter-${tag.value}`}
                      checked={value.tags.includes(tag.value)}
                      onCheckedChange={(checked) => toggleTag(tag.value, checked === true)}
                      disabled={disabled}
                    />
                    <FieldLabel htmlFor={`bulk-filter-${tag.value}`} className="cursor-pointer text-sm">{tag.label}</FieldLabel>
                  </Field>
                ))}
              </FieldGroup>
            </FieldSet>
          </div>
        </CardContent>
        <CardFooter className="flex flex-col-reverse items-stretch gap-2 sm:flex-row sm:justify-end">
          <Button type="button" variant="outline" onClick={onReset} disabled={disabled}>
            <RotateCcw data-icon="inline-start" aria-hidden="true" />Сбросить
          </Button>
          <Button type="submit" disabled={disabled || loading}>
            {loading ? "Ищем товары…" : "Применить фильтры"}
          </Button>
        </CardFooter>
      </form>
    </Card>
  )
}
