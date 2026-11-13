"use client"

import { useMemo, useState } from "react"
import useSWR, { useSWRConfig } from "swr"
import { AlertCircle, ArrowLeft, ArrowRight, Check, ListFilter, RotateCcw, Search, X } from "lucide-react"
import { ProductBulkChangeForm } from "@/components/admin/product-bulk-change-form"
import { ProductBulkFilters as ProductBulkFiltersPanel } from "@/components/admin/product-bulk-filters"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { EMPTY_PRODUCT_BULK_FILTERS, type ProductBulkChanges, type ProductBulkFilters } from "@/lib/product-bulk-edit-schema"
import type { ProductBulkPage, ProductBulkRow } from "@/lib/product-bulk-edit.server"

type CategoryOption = { id: string; name: string; isActive: boolean }
type ManualSelection = { mode: "ids"; ids: string[] }
type FilteredSelection = { mode: "filtered"; filters: ProductBulkFilters; excludedIds: string[]; expectedCount: number }
type ProductSelection = ManualSelection | FilteredSelection
type ProductBulkEditorProps = {
  adminPath: string
  categories: CategoryOption[]
  initialPage: ProductBulkPage
  totalCatalogCount: number
}
type ApiError = { error?: string }
type BulkApplyResponse = { updatedCount: number } & ApiError

const statusLabels: Record<ProductBulkRow["status"], string> = {
  ACTIVE: "В продаже",
  OUT_OF_STOCK: "Нет в наличии",
  HIDDEN: "Скрыт",
}

const tagLabels: Array<{ key: "isNew" | "isPopular" | "isPromotion"; label: string }> = [
  { key: "isNew", label: "Новинка" },
  { key: "isPopular", label: "Хит" },
  { key: "isPromotion", label: "Акция" },
]

function buildListUrl(adminPath: string, filters: ProductBulkFilters, page: number) {
  const params = new URLSearchParams({ q: filters.query, status: filters.status, page: String(page) })
  if (filters.minPrice) params.set("minPrice", filters.minPrice)
  if (filters.maxPrice) params.set("maxPrice", filters.maxPrice)
  filters.categoryIds.forEach((id) => params.append("category", id))
  filters.tags.forEach((tag) => params.append("tag", tag))
  return `${adminPath}/api/admin/products/bulk?${params.toString()}`
}

async function fetchProductPage(url: string): Promise<ProductBulkPage> {
  const response = await fetch(url, { cache: "no-store" })
  const payload = await response.json().catch(() => null) as (ProductBulkPage & ApiError) | null
  if (!response.ok || !payload) throw new Error(payload?.error || "Не удалось загрузить товары.")
  return payload
}

function formatPrice(value: string) {
  const number = Number(value)
  return Number.isFinite(number) ? `${number.toLocaleString("ru-RU", { maximumFractionDigits: 2 })} ₽` : `${value} ₽`
}

function selectedCount(selection: ProductSelection) {
  return selection.mode === "ids" ? selection.ids.length : selection.expectedCount
}

export function ProductBulkEditor({ adminPath, categories, initialPage, totalCatalogCount }: ProductBulkEditorProps) {
  const { mutate: mutateCache } = useSWRConfig()
  const [draftFilters, setDraftFilters] = useState<ProductBulkFilters>(EMPTY_PRODUCT_BULK_FILTERS)
  const [appliedFilters, setAppliedFilters] = useState<ProductBulkFilters>(EMPTY_PRODUCT_BULK_FILTERS)
  const [page, setPage] = useState(1)
  const [selection, setSelection] = useState<ProductSelection>({ mode: "ids", ids: [] })
  const [pending, setPending] = useState(false)
  const [selectingCatalog, setSelectingCatalog] = useState(false)
  const [feedback, setFeedback] = useState<{ tone: "success" | "error"; text: string } | null>(null)

  const listUrl = useMemo(() => buildListUrl(adminPath, appliedFilters, page), [adminPath, appliedFilters, page])
  const { data, error, isValidating, mutate } = useSWR<ProductBulkPage>(listUrl, fetchProductPage, {
    fallbackData: initialPage,
    keepPreviousData: true,
    revalidateOnFocus: false,
  })
  const products = data?.products ?? []
  const foundCount = data?.total ?? 0
  const currentSelectedCount = selectedCount(selection)
  const allFiltersLocked = selection.mode === "filtered"
  const selectionControlsDisabled = allFiltersLocked || pending || selectingCatalog || isValidating
  const pageSelectionDisabled = pending || selectingCatalog || isValidating || Boolean(error)
  const selectedOnPage = products.reduce((count, product) => count + (isSelected(product.id) ? 1 : 0), 0)
  const allOnPageSelected = products.length > 0 && selectedOnPage === products.length
  const pageSelectionMixed = selectedOnPage > 0 && !allOnPageSelected

  function isSelected(productId: string) {
    if (selection.mode === "ids") return selection.ids.includes(productId)
    return !selection.excludedIds.includes(productId)
  }

  function applyFilters() {
    setFeedback(null)
    setAppliedFilters({
      query: draftFilters.query.trim(),
      categoryIds: [...draftFilters.categoryIds],
      tags: [...draftFilters.tags],
      status: draftFilters.status,
      minPrice: draftFilters.minPrice.trim(),
      maxPrice: draftFilters.maxPrice.trim(),
    })
    setPage(1)
  }

  function resetFilters() {
    setDraftFilters(EMPTY_PRODUCT_BULK_FILTERS)
    setAppliedFilters(EMPTY_PRODUCT_BULK_FILTERS)
    setPage(1)
    setFeedback(null)
  }

  function toggleProduct(productId: string, checked: boolean) {
    setFeedback(null)
    if (selection.mode === "ids") {
      const next = new Set(selection.ids)
      if (checked) {
        if (next.size >= 500 && !next.has(productId)) {
          setFeedback({ tone: "error", text: "Для ручного выбора доступно не более 500 товаров. Используйте выборку по фильтрам для большего набора." })
          return
        }
        next.add(productId)
      } else {
        next.delete(productId)
      }
      setSelection({ mode: "ids", ids: [...next] })
      return
    }

    const excluded = new Set(selection.excludedIds)
    const wasSelected = !excluded.has(productId)
    if (checked) excluded.delete(productId)
    else if (wasSelected && excluded.size >= 500) {
      setFeedback({ tone: "error", text: "Для выборки можно исключить не более 500 товаров. Уточните фильтры, чтобы уменьшить список." })
      return
    } else excluded.add(productId)
    const nextSelected = selection.expectedCount + (checked && !wasSelected ? 1 : !checked && wasSelected ? -1 : 0)
    setSelection({ ...selection, excludedIds: [...excluded], expectedCount: Math.max(0, nextSelected) })
  }

  function togglePage(checked: boolean) {
    setFeedback(null)
    if (selection.mode === "ids") {
      const next = new Set(selection.ids)
      for (const product of products) {
        if (checked) next.add(product.id)
        else next.delete(product.id)
      }
      if (next.size > 500) {
        setFeedback({ tone: "error", text: "Ручной выбор ограничен 500 товарами. Выберите все товары, соответствующие фильтрам." })
        return
      }
      setSelection({ mode: "ids", ids: [...next] })
      return
    }

    const excluded = new Set(selection.excludedIds)
    let selectedChange = 0
    for (const product of products) {
      const currentlySelected = !excluded.has(product.id)
      if (checked && !currentlySelected) {
        excluded.delete(product.id)
        selectedChange += 1
      } else if (!checked && currentlySelected) {
        excluded.add(product.id)
        selectedChange -= 1
      }
  }
    if (excluded.size > 500) {
      setFeedback({ tone: "error", text: "Для выборки можно исключить не более 500 товаров. Уточните фильтры, чтобы уменьшить список." })
      return
    }
    setSelection({ ...selection, excludedIds: [...excluded], expectedCount: Math.max(0, selection.expectedCount + selectedChange) })
  }

  function selectFilteredProducts() {
    if (!data || !data.total) return
    setSelection({ mode: "filtered", filters: appliedFilters, excludedIds: [], expectedCount: data.total })
    setFeedback({ tone: "success", text: `Выбраны все ${data.total} товаров, соответствующих фильтрам. Состав выборки закреплён до её сброса.` })
  }

  async function selectEntireCatalog() {
    if (selectingCatalog) return
    setSelectingCatalog(true)
    setFeedback(null)
    try {
      const allFilters = { ...EMPTY_PRODUCT_BULK_FILTERS }
      const url = buildListUrl(adminPath, allFilters, 1)
      const allPage = await fetchProductPage(url)
      await mutateCache(url, allPage, { revalidate: false })
      setDraftFilters(allFilters)
      setAppliedFilters(allFilters)
      setPage(1)
      if (!allPage.total) {
        setSelection({ mode: "ids", ids: [] })
        setFeedback({ tone: "error", text: "В каталоге пока нет товаров для выбора." })
        return
      }
      setSelection({ mode: "filtered", filters: allFilters, excludedIds: [], expectedCount: allPage.total })
      setFeedback({ tone: "success", text: `Выбраны все ${allPage.total} товаров каталога. Состав выборки закреплён до её сброса.` })
    } catch (selectError) {
      setFeedback({ tone: "error", text: selectError instanceof Error ? selectError.message : "Не удалось выбрать весь каталог." })
    } finally {
      setSelectingCatalog(false)
    }
  }

  function clearSelection() {
    setSelection({ mode: "ids", ids: [] })
    setFeedback(null)
  }

  async function applyChanges(changes: ProductBulkChanges) {
    setPending(true)
    setFeedback(null)
    try {
      const selectionPayload = selection.mode === "ids"
        ? { mode: "ids" as const, ids: selection.ids, expectedCount: selection.ids.length }
        : { mode: "filtered" as const, filters: selection.filters, excludedIds: selection.excludedIds, expectedCount: selection.expectedCount }
      const response = await fetch(`${adminPath}/api/admin/products/bulk`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ selection: selectionPayload, changes }),
        cache: "no-store",
      })
      const payload = await response.json().catch(() => null) as BulkApplyResponse | null
      if (!response.ok || !payload) throw new Error(payload?.error || "Не удалось обновить товары.")

      setFeedback({ tone: "success", text: `Обновлено товаров: ${payload.updatedCount}. Операция выполнена атомарно, частичных изменений нет.` })
      setSelection({ mode: "ids", ids: [] })
      await mutate()
      return { success: true }
    } catch (applyError) {
      setFeedback({ tone: "error", text: applyError instanceof Error ? applyError.message : "Изменения не сохранены. Повторите попытку." })
      return { success: false }
    } finally {
      setPending(false)
    }
  }

  const visiblePage = data?.page ?? page
  const pageCount = data?.pageCount ?? 1

  return (
    <div className="flex min-w-0 flex-col gap-5">
      <ProductBulkFiltersPanel
        categories={categories}
        value={draftFilters}
        disabled={selectionControlsDisabled}
        loading={isValidating}
        onChange={setDraftFilters}
        onApply={applyFilters}
        onReset={resetFilters}
      />

      {allFiltersLocked ? (
        <Alert>
          <ListFilter aria-hidden="true" />
          <AlertTitle>Выборка закреплена</AlertTitle>
          <AlertDescription>Выбраны все товары по исходным фильтрам. Фильтры зафиксированы, чтобы подтверждение и обновление затронули один и тот же набор.</AlertDescription>
        </Alert>
      ) : null}

      {feedback ? (
        <Alert variant={feedback.tone === "error" ? "destructive" : "default"}>
          {feedback.tone === "error" ? <AlertCircle aria-hidden="true" /> : <Check aria-hidden="true" />}
          <AlertTitle>{feedback.tone === "error" ? "Операция не выполнена" : "Выбор обновлён"}</AlertTitle>
          <AlertDescription>{feedback.text}</AlertDescription>
        </Alert>
      ) : null}

      {error ? (
        <Alert variant="destructive">
          <AlertCircle aria-hidden="true" />
          <AlertTitle>Не удалось загрузить список</AlertTitle>
          <AlertDescription className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <span>{error.message}</span>
            <Button type="button" size="sm" variant="outline" onClick={() => void mutate()}><RotateCcw data-icon="inline-start" aria-hidden="true" />Повторить</Button>
          </AlertDescription>
        </Alert>
      ) : null}

      <Card className="min-w-0">
        <CardHeader className="gap-3 border-b border-border/70 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="font-medium">Товары</CardTitle>
            <CardDescription className="mt-1" aria-live="polite">
              Найдено: <span className="font-medium text-foreground">{foundCount}</span>
              <span className="px-1.5">·</span>
              Выбрано: <span className="font-medium text-foreground">{currentSelectedCount}</span>
              {isValidating ? <span className="ml-2 text-muted-foreground">Обновление…</span> : null}
            </CardDescription>
          </div>
          <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:justify-end">
              <Button type="button" variant="outline" size="sm" disabled={!foundCount || pageSelectionDisabled || allFiltersLocked} onClick={selectFilteredProducts}>
              <ListFilter data-icon="inline-start" aria-hidden="true" />Выбрать все по фильтрам
            </Button>
              <Button type="button" variant="outline" size="sm" disabled={selectingCatalog || pending || !totalCatalogCount} onClick={selectEntireCatalog}>
              {selectingCatalog ? "Загружаем…" : "Выбрать весь каталог"}
            </Button>
            {currentSelectedCount > 0 || selection.mode === "filtered" ? (
              <Button type="button" variant="ghost" size="sm" onClick={clearSelection} disabled={pending || selectingCatalog}>
                <X data-icon="inline-start" aria-hidden="true" />Снять выбор
              </Button>
            ) : null}
          </div>
        </CardHeader>

        {selection.mode === "filtered" ? (
          <CardContent className="border-b border-border/70 py-3">
            <p className="text-xs leading-relaxed text-muted-foreground">Снятие чекбокса исключает товар из массового изменения. Чтобы выбрать другой набор, сначала снимите выбор.</p>
          </CardContent>
        ) : null}

        <CardContent className="min-w-0 px-0 py-0">
          <Table className="min-w-[760px]">
            <TableHeader>
              <TableRow>
                <TableHead className="w-12 px-4">
                  <Checkbox
                    checked={allOnPageSelected}
                    aria-checked={pageSelectionMixed ? "mixed" : allOnPageSelected}
                    onCheckedChange={(checked) => togglePage(checked === true)}
                    aria-label="Выбрать все товары на этой странице"
                    disabled={!products.length || pageSelectionDisabled}
                  />
                </TableHead>
                <TableHead>Товар</TableHead>
                <TableHead>Категория</TableHead>
                <TableHead>Статус</TableHead>
                <TableHead>Метки</TableHead>
                <TableHead className="text-right">Цена</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {products.map((product) => (
                <TableRow key={product.id} data-state={isSelected(product.id) ? "selected" : undefined}>
                  <TableCell className="px-4">
                    <Checkbox
                      checked={isSelected(product.id)}
                      onCheckedChange={(checked) => toggleProduct(product.id, checked === true)}
                      aria-label={`Выбрать товар ${product.name}`}
                      disabled={pageSelectionDisabled}
                    />
                  </TableCell>
                  <TableCell className="max-w-72 whitespace-normal">
                    <p className="line-clamp-2 font-medium text-foreground">{product.name}</p>
                    {product.weightGrams ? <p className="mt-1 text-xs text-muted-foreground">{product.weightGrams} г</p> : null}
                  </TableCell>
                  <TableCell className="max-w-48 whitespace-normal text-muted-foreground">{product.categoryName}</TableCell>
                  <TableCell>
                    <Badge variant={product.status === "ACTIVE" ? "secondary" : "outline"}>{statusLabels[product.status]}</Badge>
                  </TableCell>
                  <TableCell className="whitespace-normal">
                    <div className="flex flex-wrap gap-1">
                      {tagLabels.filter((tag) => product[tag.key]).map((tag) => <Badge key={tag.key} variant="outline">{tag.label}</Badge>)}
                      {!tagLabels.some((tag) => product[tag.key]) ? <span className="text-xs text-muted-foreground">—</span> : null}
                    </div>
                  </TableCell>
                  <TableCell className="text-right font-medium tabular-nums">
                    <span>{formatPrice(product.price)}</span>
                    {product.oldPrice ? <span className="mt-1 block text-xs font-normal text-muted-foreground line-through">{formatPrice(product.oldPrice)}</span> : null}
                  </TableCell>
                </TableRow>
              ))}
              {!products.length ? (
                <TableRow>
                  <TableCell colSpan={6} className="h-36 whitespace-normal text-center text-sm text-muted-foreground">
                    <div className="mx-auto flex max-w-md flex-col items-center gap-2">
                      <Search aria-hidden="true" className="text-muted-foreground" />
                      <p>По заданным условиям товары не найдены.</p>
                      {appliedFilters.query || appliedFilters.categoryIds.length || appliedFilters.tags.length || appliedFilters.status !== "ALL" ? (
                        <Button type="button" variant="link" size="sm" onClick={resetFilters}>Сбросить фильтры</Button>
                      ) : null}
                    </div>
                  </TableCell>
                </TableRow>
              ) : null}
            </TableBody>
          </Table>
        </CardContent>

        <CardFooter className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs text-muted-foreground">Страница {visiblePage} из {pageCount} · по 50 товаров на странице</p>
          <div className="flex items-center gap-2">
            <Button type="button" variant="outline" size="sm" aria-label="Предыдущая страница" disabled={visiblePage <= 1 || pageSelectionDisabled} onClick={() => setPage((current) => Math.max(1, current - 1))}>
              <ArrowLeft data-icon="inline-start" aria-hidden="true" />Назад
            </Button>
            <Button type="button" variant="outline" size="sm" aria-label="Следующая страница" disabled={visiblePage >= pageCount || pageSelectionDisabled} onClick={() => setPage((current) => current + 1)}>
              Вперёд<ArrowRight data-icon="inline-end" aria-hidden="true" />
            </Button>
          </div>
        </CardFooter>
      </Card>

      <ProductBulkChangeForm categories={categories} selectedCount={currentSelectedCount} pending={pending} onApply={applyChanges} />
    </div>
  )
}
