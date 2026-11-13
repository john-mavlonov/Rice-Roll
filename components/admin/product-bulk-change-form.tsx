"use client"

import { useMemo, useState } from "react"
import { AlertCircle, Check, LoaderCircle } from "lucide-react"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import { Field, FieldContent, FieldDescription, FieldGroup, FieldLabel, FieldLegend, FieldSet } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import { productBulkChangesSchema, type ProductBulkChanges } from "@/lib/product-bulk-edit-schema"

type CategoryOption = { id: string; name: string; isActive: boolean }
type MoneyMode = "set" | "increase" | "decrease" | "increasePercent" | "decreasePercent"
type OldPriceMode = MoneyMode | "clear"
type TagMode = "keep" | "enable" | "disable"
type ApplyResult = { success: boolean }

type ProductBulkChangeFormProps = {
  categories: CategoryOption[]
  selectedCount: number
  pending: boolean
  onApply: (changes: ProductBulkChanges) => Promise<ApplyResult>
}

type FieldChangeProps = {
  id: string
  label: string
  enabled: boolean
  description?: string
  onEnabledChange: (enabled: boolean) => void
  children: React.ReactNode
}

const moneyModes: Array<{ value: MoneyMode; label: string }> = [
  { value: "set", label: "Установить цену" },
  { value: "increase", label: "Увеличить на сумму" },
  { value: "decrease", label: "Уменьшить на сумму" },
  { value: "increasePercent", label: "Увеличить на процент" },
  { value: "decreasePercent", label: "Уменьшить на процент" },
]

const oldPriceModes: Array<{ value: OldPriceMode; label: string }> = [
  ...moneyModes,
  { value: "clear", label: "Очистить старую цену" },
]

const tagModeOptions = [
  { value: "keep", label: "Без изменений" },
  { value: "enable", label: "Включить" },
  { value: "disable", label: "Отключить" },
] as const

const tagLabels = {
  isNew: "Новинка",
  isPopular: "Хит",
  isPromotion: "Акция",
} as const

const statusOptions = [
  { value: "ACTIVE", label: "В продаже" },
  { value: "OUT_OF_STOCK", label: "Нет в наличии" },
  { value: "HIDDEN", label: "Скрыт" },
] as const

const defaultEnabled = {
  name: false,
  shortDescription: false,
  description: false,
  categoryId: false,
  status: false,
  price: false,
  oldPrice: false,
  weightGrams: false,
  ingredients: false,
}

function FieldChange({ id, label, enabled, description, onEnabledChange, children }: FieldChangeProps) {
  return (
    <Field orientation="horizontal" className="items-start rounded-xl border border-border/70 bg-background p-3">
      <Checkbox
        id={`${id}-change`}
        aria-label={`Изменить поле «${label}»`}
        checked={enabled}
        onCheckedChange={(checked) => onEnabledChange(checked === true)}
      />
      <FieldContent className="min-w-0 gap-2">
        <FieldLabel htmlFor={id} className="font-medium">{label}</FieldLabel>
        {children}
        {description ? <FieldDescription>{description}</FieldDescription> : null}
      </FieldContent>
    </Field>
  )
}

function moneyActionLabel(mode: MoneyMode, value: string) {
  const action = {
    set: "Установить",
    increase: "Увеличить на",
    decrease: "Уменьшить на",
    increasePercent: "Увеличить на",
    decreasePercent: "Уменьшить на",
  }[mode]
  const unit = mode.endsWith("Percent") ? "%" : " ₽"
  return `${action} ${value}${unit}`
}

export function ProductBulkChangeForm({ categories, selectedCount, pending, onApply }: ProductBulkChangeFormProps) {
  const [enabled, setEnabled] = useState(defaultEnabled)
  const [values, setValues] = useState({
    name: "",
    shortDescription: "",
    description: "",
    categoryId: "",
    status: "" as "" | "ACTIVE" | "OUT_OF_STOCK" | "HIDDEN",
    priceMode: "set" as MoneyMode,
    priceValue: "",
    oldPriceMode: "set" as OldPriceMode,
    oldPriceValue: "",
    weightGrams: "",
    ingredients: "",
  })
  const [tagModes, setTagModes] = useState<Record<keyof typeof tagLabels, TagMode>>({ isNew: "keep", isPopular: "keep", isPromotion: "keep" })
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [showValidation, setShowValidation] = useState(false)

  const categoryNames = useMemo(() => new Map(categories.map((category) => [category.id, category.name])), [categories])
  const categorySelectItems = useMemo(() => categories.map((category) => ({
    value: category.id,
    label: `${category.name}${!category.isActive ? " · скрыта" : ""}`,
  })), [categories])
  const compiled = useMemo(() => {
    const changes: Record<string, unknown> = {}
    const summary: string[] = []

    if (enabled.name) {
      changes.name = values.name
      summary.push(`Название: «${values.name || "не указано"}»`)
    }
    if (enabled.shortDescription) {
      changes.shortDescription = values.shortDescription
      summary.push(values.shortDescription ? "Краткое описание: заменить" : "Краткое описание: очистить")
    }
    if (enabled.description) {
      changes.description = values.description
      summary.push("Полное описание: заменить")
    }
    if (enabled.categoryId) {
      changes.categoryId = values.categoryId
      summary.push(`Категория: ${categoryNames.get(values.categoryId) ?? "не выбрана"}`)
    }
    if (enabled.status) {
      changes.status = values.status
      summary.push(`Статус: ${statusOptions.find((option) => option.value === values.status)?.label ?? "не выбран"}`)
    }
    if (enabled.weightGrams) {
      changes.weightGrams = values.weightGrams === "" ? null : Number(values.weightGrams)
      summary.push(values.weightGrams === "" ? "Вес: очистить" : `Вес: ${values.weightGrams} г`)
    }
    if (enabled.ingredients) {
      changes.ingredients = values.ingredients
      summary.push(values.ingredients ? "Состав: заменить" : "Состав: очистить")
    }

    const tags: Record<string, boolean> = {}
    for (const [key, mode] of Object.entries(tagModes) as Array<[keyof typeof tagLabels, TagMode]>) {
      if (mode === "keep") continue
      tags[key] = mode === "enable"
      summary.push(`Метка «${tagLabels[key]}»: ${mode === "enable" ? "включить" : "отключить"}`)
    }
    if (Object.keys(tags).length) changes.tags = tags

    if (enabled.price) {
      changes.price = { mode: values.priceMode, value: values.priceValue }
      summary.push(`Цена: ${moneyActionLabel(values.priceMode, values.priceValue || "—")}`)
    }
    if (enabled.oldPrice) {
      changes.oldPrice = values.oldPriceMode === "clear"
        ? { mode: "clear" }
        : { mode: values.oldPriceMode, value: values.oldPriceValue }
      summary.push(values.oldPriceMode === "clear" ? "Старая цена: очистить" : `Старая цена: ${moneyActionLabel(values.oldPriceMode, values.oldPriceValue || "—")}`)
    }

    const parsed = productBulkChangesSchema.safeParse(changes)
    return {
      changes: parsed.success ? parsed.data : null,
      error: parsed.success ? null : parsed.error.issues[0]?.message ?? "Проверьте значения выбранных полей.",
      summary,
    }
  }, [categoryNames, enabled, tagModes, values])

  function updateEnabled(field: keyof typeof defaultEnabled, isEnabled: boolean) {
    setEnabled((current) => ({ ...current, [field]: isEnabled }))
  }

  function updateValue<Key extends keyof typeof values>(key: Key, value: typeof values[Key]) {
    setValues((current) => ({ ...current, [key]: value }))
  }

  function startConfirmation() {
    setShowValidation(true)
    if (selectedCount > 0 && compiled.changes) setConfirmOpen(true)
  }

  async function confirmChanges() {
    if (!compiled.changes) return
    const result = await onApply(compiled.changes)
    setConfirmOpen(false)
    if (result.success) {
      setEnabled(defaultEnabled)
      setValues({ name: "", shortDescription: "", description: "", categoryId: "", status: "", priceMode: "set", priceValue: "", oldPriceMode: "set", oldPriceValue: "", weightGrams: "", ingredients: "" })
      setTagModes({ isNew: "keep", isPopular: "keep", isPromotion: "keep" })
      setShowValidation(false)
    }
  }

  return (
    <Card>
      <CardHeader className="border-b border-border/70">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <CardTitle className="font-medium">Параметры для изменения</CardTitle>
            <CardDescription className="mt-1">Отмечайте только те поля, которые нужно обновить. Неотмеченные данные не попадут в запрос.</CardDescription>
          </div>
          <span className="rounded-full bg-secondary px-3 py-1.5 text-xs font-medium text-secondary-foreground">Выбрано: {selectedCount}</span>
        </div>
      </CardHeader>

      <CardContent className="flex flex-col gap-5 pt-4">
        <section aria-labelledby="bulk-text-fields-title">
          <FieldSet className="gap-3">
            <FieldLegend id="bulk-text-fields-title" variant="label" className="mb-0">Тексты и состав</FieldLegend>
            <FieldGroup className="gap-3 lg:grid lg:grid-cols-2">
              <FieldChange id="bulk-name" label="Название товара" enabled={enabled.name} onEnabledChange={(checked) => updateEnabled("name", checked)}>
                <Input id="bulk-name" value={values.name} onChange={(event) => updateValue("name", event.target.value)} disabled={!enabled.name} maxLength={120} placeholder="Новое название" />
              </FieldChange>
              <FieldChange id="bulk-short-description" label="Краткое описание" enabled={enabled.shortDescription} onEnabledChange={(checked) => updateEnabled("shortDescription", checked)} description="Пустое значение очистит краткое описание.">
                <Textarea id="bulk-short-description" value={values.shortDescription} onChange={(event) => updateValue("shortDescription", event.target.value)} disabled={!enabled.shortDescription} maxLength={240} rows={2} placeholder="Короткий текст для карточки" />
              </FieldChange>
              <FieldChange id="bulk-description" label="Полное описание" enabled={enabled.description} onEnabledChange={(checked) => updateEnabled("description", checked)}>
                <Textarea id="bulk-description" value={values.description} onChange={(event) => updateValue("description", event.target.value)} disabled={!enabled.description} maxLength={5000} rows={3} placeholder="Подробное описание товара" />
              </FieldChange>
              <FieldChange id="bulk-ingredients" label="Состав" enabled={enabled.ingredients} onEnabledChange={(checked) => updateEnabled("ingredients", checked)} description="Пустое значение очистит состав.">
                <Textarea id="bulk-ingredients" value={values.ingredients} onChange={(event) => updateValue("ingredients", event.target.value)} disabled={!enabled.ingredients} maxLength={2000} rows={2} placeholder="Состав товара" />
              </FieldChange>
            </FieldGroup>
          </FieldSet>
        </section>

        <section aria-labelledby="bulk-catalog-fields-title">
          <FieldSet className="gap-3">
            <FieldLegend id="bulk-catalog-fields-title" variant="label" className="mb-0">Каталог и доступность</FieldLegend>
            <FieldGroup className="gap-3 lg:grid lg:grid-cols-2">
              <FieldChange id="bulk-category" label="Категория" enabled={enabled.categoryId} onEnabledChange={(checked) => updateEnabled("categoryId", checked)}>
                <Select items={categorySelectItems} value={values.categoryId} onValueChange={(value) => updateValue("categoryId", value ?? "")} disabled={!enabled.categoryId}>
                  <SelectTrigger id="bulk-category" className="w-full" aria-label="Новая категория">
                    <SelectValue placeholder="Выберите категорию" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectGroup>
                      {categorySelectItems.map((category) => <SelectItem key={category.value} value={category.value}>{category.label}</SelectItem>)}
                    </SelectGroup>
                  </SelectContent>
                </Select>
              </FieldChange>
              <FieldChange id="bulk-status" label="Статус" enabled={enabled.status} onEnabledChange={(checked) => updateEnabled("status", checked)}>
                <Select items={statusOptions} value={values.status} onValueChange={(value) => updateValue("status", (value ?? "") as typeof values.status)} disabled={!enabled.status}>
                  <SelectTrigger id="bulk-status" className="w-full" aria-label="Новый статус">
                    <SelectValue placeholder="Выберите статус" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectGroup>
                      {statusOptions.map((option) => <SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>)}
                    </SelectGroup>
                  </SelectContent>
                </Select>
              </FieldChange>
            </FieldGroup>
            <FieldSet className="gap-2 rounded-xl border border-border/70 bg-background p-3">
              <FieldLegend variant="label" className="mb-0">Метки товаров</FieldLegend>
              <FieldDescription>«Без изменений» сохраняет текущее значение метки у каждого товара.</FieldDescription>
              <FieldGroup className="gap-3 sm:grid sm:grid-cols-3">
                {(Object.keys(tagLabels) as Array<keyof typeof tagLabels>).map((tag) => (
                  <Field key={tag}>
                    <FieldLabel htmlFor={`bulk-tag-${tag}`}>{tagLabels[tag]}</FieldLabel>
                    <Select items={tagModeOptions} value={tagModes[tag]} onValueChange={(value) => { if (value === "keep" || value === "enable" || value === "disable") setTagModes((current) => ({ ...current, [tag]: value })) }}>
                      <SelectTrigger id={`bulk-tag-${tag}`} className="w-full" aria-label={`Операция с меткой «${tagLabels[tag]}»`}>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectGroup>
                          {tagModeOptions.map((option) => <SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>)}
                        </SelectGroup>
                      </SelectContent>
                    </Select>
                  </Field>
                ))}
              </FieldGroup>
            </FieldSet>
          </FieldSet>
        </section>

        <section aria-labelledby="bulk-price-fields-title">
          <FieldSet className="gap-3">
            <FieldLegend id="bulk-price-fields-title" variant="label" className="mb-0">Цены и вес</FieldLegend>
            <FieldGroup className="gap-3 lg:grid lg:grid-cols-2">
              <FieldChange id="bulk-price" label="Цена" enabled={enabled.price} onEnabledChange={(checked) => updateEnabled("price", checked)} description="Снижение, которое уводит цену ниже нуля, будет отклонено целиком.">
                <div className="grid min-w-0 gap-2 sm:grid-cols-[minmax(0,1fr)_8rem]">
                  <Select items={moneyModes} value={values.priceMode} onValueChange={(value) => { if (moneyModes.some((mode) => mode.value === value)) updateValue("priceMode", value as MoneyMode) }} disabled={!enabled.price}>
                    <SelectTrigger className="w-full" aria-label="Операция с ценой">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectGroup>{moneyModes.map((mode) => <SelectItem key={mode.value} value={mode.value}>{mode.label}</SelectItem>)}</SelectGroup>
                    </SelectContent>
                  </Select>
                  <Input id="bulk-price" inputMode="decimal" value={values.priceValue} onChange={(event) => updateValue("priceValue", event.target.value)} disabled={!enabled.price} placeholder={values.priceMode.endsWith("Percent") ? "10 %" : "100 ₽"} aria-label="Сумма или процент для изменения цены" />
                </div>
              </FieldChange>
              <FieldChange id="bulk-old-price" label="Старая цена" enabled={enabled.oldPrice} onEnabledChange={(checked) => updateEnabled("oldPrice", checked)} description="Для отсутствующей старой цены процентные и суммовые операции оставляют поле пустым.">
                <div className="grid min-w-0 gap-2 sm:grid-cols-[minmax(0,1fr)_8rem]">
                  <Select items={oldPriceModes} value={values.oldPriceMode} onValueChange={(value) => { if (oldPriceModes.some((mode) => mode.value === value)) updateValue("oldPriceMode", value as OldPriceMode) }} disabled={!enabled.oldPrice}>
                    <SelectTrigger className="w-full" aria-label="Операция со старой ценой">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectGroup>{oldPriceModes.map((mode) => <SelectItem key={mode.value} value={mode.value}>{mode.label}</SelectItem>)}</SelectGroup>
                    </SelectContent>
                  </Select>
                  <Input id="bulk-old-price" inputMode="decimal" value={values.oldPriceValue} onChange={(event) => updateValue("oldPriceValue", event.target.value)} disabled={!enabled.oldPrice || values.oldPriceMode === "clear"} placeholder={values.oldPriceMode.endsWith("Percent") ? "10 %" : "100 ₽"} aria-label="Сумма или процент для изменения старой цены" />
                </div>
              </FieldChange>
              <FieldChange id="bulk-weight" label="Вес, г" enabled={enabled.weightGrams} onEnabledChange={(checked) => updateEnabled("weightGrams", checked)} description="Оставьте поле пустым, чтобы очистить вес.">
                <Input id="bulk-weight" type="number" min="0" max="500000" step="1" inputMode="numeric" value={values.weightGrams} onChange={(event) => updateValue("weightGrams", event.target.value)} disabled={!enabled.weightGrams} placeholder="Например, 250" />
              </FieldChange>
            </FieldGroup>
          </FieldSet>
        </section>

        {showValidation && compiled.error ? (
          <Alert variant="destructive">
            <AlertCircle aria-hidden="true" />
            <AlertTitle>Проверьте изменения</AlertTitle>
            <AlertDescription>{compiled.error}</AlertDescription>
          </Alert>
        ) : null}
      </CardContent>

      <CardFooter className="flex flex-col items-stretch gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs leading-relaxed text-muted-foreground">Изменения будут применены одной транзакцией: при ошибке все обновления отменяются.</p>
        <Button type="button" className="shrink-0" disabled={pending || selectedCount === 0} onClick={startConfirmation}>
          {pending ? <LoaderCircle data-icon="inline-start" aria-hidden="true" className="animate-spin" /> : <Check data-icon="inline-start" aria-hidden="true" />}
          {pending ? "Применяем…" : "Проверить и применить"}
        </Button>
      </CardFooter>

      <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <AlertDialogContent className="max-h-[calc(100dvh-2rem)] max-w-[min(92vw,40rem)] overflow-y-auto">
          <AlertDialogHeader className="place-items-start text-left">
            <AlertDialogTitle className="text-pretty">Применить изменения к {selectedCount} товарам?</AlertDialogTitle>
            <AlertDialogDescription>Перед сохранением проверьте выбранные поля и операции. Остальные параметры товаров сохранятся без изменений.</AlertDialogDescription>
          </AlertDialogHeader>
          <ul className="flex flex-col gap-2 rounded-xl border border-border/70 bg-muted/50 p-4 text-sm leading-relaxed">
            {compiled.summary.map((item) => <li key={item} className="flex gap-2"><Check aria-hidden="true" className="mt-0.5 text-primary" /><span>{item}</span></li>)}
          </ul>
          <p className="text-xs leading-relaxed text-muted-foreground">Если состав выборки изменился после подтверждения, операция будет отменена без частичных обновлений.</p>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={pending}>Вернуться</AlertDialogCancel>
            <AlertDialogAction type="button" disabled={pending || !compiled.changes} onClick={confirmChanges}>
              {pending ? <LoaderCircle data-icon="inline-start" aria-hidden="true" className="animate-spin" /> : null}
              {pending ? "Сохраняем…" : "Подтвердить изменения"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Card>
  )
}
