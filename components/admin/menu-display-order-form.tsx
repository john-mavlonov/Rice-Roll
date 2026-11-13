"use client"

import { useState } from "react"
import { ArrowDown, ArrowUp, RotateCcw, Save } from "lucide-react"
import { Button } from "@/components/ui/button"
import { resetMenuDisplayOrderAction, saveMenuDisplayOrderAction } from "@/app/admin/menu-display-actions"
import { MENU_GLOBAL_SORT_OPTIONS, MENU_PRODUCT_SORT_OPTIONS, type MenuGlobalSort, type MenuProductSort } from "@/lib/menu-display-order"

type CategoryOption = { id: string; name: string; sortOrder: number; isActive: boolean }

type MenuDisplayOrderFormProps = {
  categories: CategoryOption[]
  initialCategoryOrder: string[]
  initialCategorySorts: Record<string, MenuProductSort>
  initialGlobalSort: MenuGlobalSort
}

export function MenuDisplayOrderForm({ categories, initialCategoryOrder, initialCategorySorts, initialGlobalSort }: MenuDisplayOrderFormProps) {
  const [categoryOrder, setCategoryOrder] = useState(initialCategoryOrder)
  const [categorySorts, setCategorySorts] = useState(initialCategorySorts)
  const [globalSort, setGlobalSort] = useState(initialGlobalSort)
  const categoryById = new Map(categories.map((category) => [category.id, category]))
  const orderedCategories = categoryOrder.flatMap((id) => {
    const category = categoryById.get(id)
    return category ? [category] : []
  })

  const moveCategory = (categoryId: string, direction: -1 | 1) => {
    setGlobalSort("categories")
    setCategoryOrder((currentOrder) => {
      const currentIndex = currentOrder.indexOf(categoryId)
      const nextIndex = currentIndex + direction
      if (currentIndex < 0 || nextIndex < 0 || nextIndex >= currentOrder.length) return currentOrder
      const nextOrder = [...currentOrder]
      ;[nextOrder[currentIndex], nextOrder[nextIndex]] = [nextOrder[nextIndex], nextOrder[currentIndex]]
      return nextOrder
    })
  }

  return (
    <div className="flex flex-col gap-4">
      <form action={saveMenuDisplayOrderAction} className="flex flex-col gap-4">
        <input type="hidden" name="categoryOrder" value={JSON.stringify(categoryOrder)} />
        <input type="hidden" name="categorySorts" value={JSON.stringify(categorySorts)} />
        <input type="hidden" name="globalSort" value={globalSort} />

        <section aria-labelledby="global-order-heading" className="rounded-3xl border border-border/70 bg-card p-5 sm:p-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h2 id="global-order-heading" className="text-base font-semibold">Общая сортировка</h2>
              <p className="mt-1 max-w-2xl text-sm leading-relaxed text-muted-foreground">Общая сортировка действует на весь каталог. Индивидуальный порядок категорий и сортировка внутри каждой категории применяются в режиме «Сначала категории»; изменение настроек ниже автоматически включит этот режим.</p>
            </div>
            <div className="w-full sm:max-w-md">
              <label htmlFor="menu-global-sort" className="mb-2 block text-xs font-medium">Порядок по умолчанию</label>
              <select id="menu-global-sort" value={globalSort} onChange={(event) => setGlobalSort(event.target.value as MenuGlobalSort)} className="h-11 w-full rounded-xl border border-input bg-background px-3 text-sm text-foreground">
                {MENU_GLOBAL_SORT_OPTIONS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
              </select>
            </div>
          </div>
        </section>

        {globalSort !== "categories" ? (
          <div className="flex flex-col gap-3 rounded-2xl border border-border/70 bg-muted/50 p-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="max-w-3xl text-sm leading-relaxed text-muted-foreground">Сейчас действует общая сортировка «{MENU_GLOBAL_SORT_OPTIONS.find((option) => option.value === globalSort)?.label ?? "по умолчанию"}». Порядок категорий и индивидуальные настройки ниже пока не влияют на каталог.</p>
            <Button type="button" variant="outline" className="shrink-0" onClick={() => setGlobalSort("categories")}>Включить порядок категорий</Button>
          </div>
        ) : null}

        <section aria-labelledby="category-order-heading" className="overflow-hidden rounded-3xl border border-border/70 bg-card">
          <div className="flex flex-col gap-1 border-b border-border/70 px-5 py-4 sm:px-6">
            <h2 id="category-order-heading" className="text-base font-semibold">Порядок категорий</h2>
            <p className="text-sm leading-relaxed text-muted-foreground">Используется в списке категорий и в режиме сортировки по категориям.</p>
          </div>
          {orderedCategories.length ? (
            <ol className="divide-y divide-border/70">
              {orderedCategories.map((category, index) => (
                <li key={category.id} className="flex flex-col gap-4 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
                  <div className="flex min-w-0 items-center gap-3">
                    <span aria-label={`Позиция ${index + 1}`} className="flex size-8 shrink-0 items-center justify-center rounded-full bg-secondary text-xs font-medium text-secondary-foreground">{index + 1}</span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">{category.name}</p>
                      <p className="mt-1 text-xs text-muted-foreground">{category.isActive ? "В меню" : "Скрыта"}</p>
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      <Button type="button" variant="outline" size="icon-sm" aria-label={`Переместить категорию «${category.name}» выше`} disabled={index === 0} onClick={() => moveCategory(category.id, -1)}>
                        <ArrowUp aria-hidden="true" />
                      </Button>
                      <Button type="button" variant="outline" size="icon-sm" aria-label={`Переместить категорию «${category.name}» ниже`} disabled={index === orderedCategories.length - 1} onClick={() => moveCategory(category.id, 1)}>
                        <ArrowDown aria-hidden="true" />
                      </Button>
                    </div>
                  </div>
                  <div className="w-full sm:max-w-sm">
                    <label htmlFor={`category-sort-${category.id}`} className="mb-2 block text-xs font-medium">Сортировка товаров</label>
                    <select id={`category-sort-${category.id}`} value={categorySorts[category.id] ?? "newest"} onChange={(event) => { setGlobalSort("categories"); setCategorySorts((current) => ({ ...current, [category.id]: event.target.value as MenuProductSort })) }} className="h-10 w-full rounded-xl border border-input bg-background px-3 text-sm text-foreground">
                      {MENU_PRODUCT_SORT_OPTIONS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
                    </select>
                  </div>
                </li>
              ))}
            </ol>
          ) : (
            <p className="px-5 py-10 text-center text-sm text-muted-foreground">Сначала добавьте хотя бы одну категорию.</p>
          )}
        </section>

        <div className="flex justify-end">
          <Button type="submit" className="rounded-full"><Save data-icon="inline-start" aria-hidden="true" />Сохранить порядок</Button>
        </div>
      </form>

      <form action={resetMenuDisplayOrderAction} className="flex justify-end">
        <Button type="submit" variant="outline" className="rounded-full"><RotateCcw data-icon="inline-start" aria-hidden="true" />Восстановить стандартный порядок</Button>
      </form>
    </div>
  )
}
