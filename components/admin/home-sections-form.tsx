// Компонент интерактивный: работает в браузере
"use client"

// Хук состояния и тип дочернего RSC-контента
import { Children, useState, type ReactNode } from "react"
import { HOME_CATEGORY_LAYOUTS, paginateHomeCategoryItems } from "@/lib/home-category-layout"
// Группы переключателей для числа строк и формы карточек
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
// Иконки стрелок
import { ArrowDown, ArrowUp } from "lucide-react"
// Кнопка
import { Button } from "@/components/ui/button"
// Поле ввода
import { Input } from "@/components/ui/input"
// Серверное действие: сохранение блоков главной
import { saveHomeSectionsAction } from "@/app/admin/actions"

// Блок главной: ключ, название, видимость и порядок
type Section = { key: string; label: string; isActive: boolean; sortOrder: number }

// Форма, где блоки главной переставляются стрелками, переименовываются и скрываются
export function HomeSectionsForm({ initialSections, initialCategoryRows, initialCategoryShape, children }: { initialSections: Section[]; initialCategoryRows: number; initialCategoryShape: string; children: ReactNode }) {
  // Список блоков, отсортированный по порядку
  const [sections, setSections] = useState(() => [...initialSections].sort((a, b) => a.sortOrder - b.sortOrder))
  // Максимальное число рядов в горизонтальных страницах категорий
  const [categoryRows, setCategoryRows] = useState(initialCategoryRows)
  // Форма карточек в горизонтальной ленте категорий
  const [categoryShape, setCategoryShape] = useState<"rectangle" | "square">(initialCategoryShape === "square" ? "square" : "rectangle")
  const childCards = Children.toArray(children)
  const previewCards: ReactNode[] = childCards.length ? childCards : [<div className="home-category-card flex items-end rounded-[1.4rem] bg-secondary p-4 text-sm text-secondary-foreground">Здесь появится категория после её добавления в каталог.</div>]

  // Сдвигает блок на одну позицию вверх (-1) или вниз (1)
  const move = (index: number, direction: -1 | 1) => {
    // Куда переносим блок
    const target = index + direction
    // За границы списка не выходим
    if (target < 0 || target >= sections.length) return
    setSections((current) => {
      const next = [...current]
      // Меняем два соседних блока местами
      ;[next[index], next[target]] = [next[target], next[index]]
      // Пересчитываем порядок по новым позициям
      return next.map((section, sortOrder) => ({ ...section, sortOrder }))
    })
  }

  return (
    // Форма вызывает серверное действие сохранения
    <form action={saveHomeSectionsAction} className="flex flex-col gap-4">
      {/* Настройки отправляются вместе с порядком и видимостью блоков */}
      <input type="hidden" name="sections" value={JSON.stringify(sections.map((section, sortOrder) => ({ ...section, sortOrder })))} />
      <input type="hidden" name="categoryRows" value={categoryRows} />
      <input type="hidden" name="categoryShape" value={categoryShape} />
      <div className="grid gap-4 rounded-2xl border border-border/70 bg-background p-4 sm:grid-cols-2">
        <fieldset className="min-w-0">
          <legend className="text-sm font-medium">Максимум рядов</legend>
          <p className="mt-1 text-xs leading-relaxed text-muted-foreground">Количество колонок подстраивается под экран; карточки листаются страницами.</p>
          <ToggleGroup aria-label="Количество строк категорий" value={[String(categoryRows)]} onValueChange={(value) => { const selected = Number(value[0]); if (selected >= 1 && selected <= 3) setCategoryRows(selected) }} variant="outline" size="sm" spacing={1} className="mt-3 w-full">
            <ToggleGroupItem value="1" className="flex-1">1 ряд</ToggleGroupItem>
            <ToggleGroupItem value="2" className="flex-1">2 ряда</ToggleGroupItem>
            <ToggleGroupItem value="3" className="flex-1">3 ряда</ToggleGroupItem>
          </ToggleGroup>
        </fieldset>
        <fieldset className="min-w-0">
          <legend className="text-sm font-medium">Форма карточек</legend>
          <p className="mt-1 text-xs leading-relaxed text-muted-foreground">Выберите пропорции карточек категорий.</p>
          <ToggleGroup aria-label="Форма карточек категорий" value={[categoryShape]} onValueChange={(value) => { const selected = value[0]; if (selected === "rectangle" || selected === "square") setCategoryShape(selected) }} variant="outline" size="sm" spacing={1} className="mt-3 w-full">
            <ToggleGroupItem value="rectangle" className="flex-1"><span aria-hidden="true" className="h-3 w-5 rounded-sm border border-current" />Прямоугольные</ToggleGroupItem>
            <ToggleGroupItem value="square" className="flex-1"><span aria-hidden="true" className="size-3 rounded-sm border border-current" />Квадратные</ToggleGroupItem>
          </ToggleGroup>
        </fieldset>
      </div>
      <section aria-labelledby="home-category-preview-title" className="rounded-2xl border border-border/70 bg-background p-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div><p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">ПРЕДПРОСМОТР</p><h3 id="home-category-preview-title" className="mt-1 text-sm font-medium">Категории на главной</h3></div>
          <span className="rounded-full bg-secondary px-3 py-1 text-xs text-secondary-foreground">до {categoryRows} {categoryRows === 1 ? "ряда" : "рядов"} · {categoryShape === "square" ? "квадратные" : "прямоугольные"}</span>
        </div>
        <div className="mt-4 rounded-xl border border-border/70 bg-card p-3">
          {HOME_CATEGORY_LAYOUTS.map((layout) => (
            <div key={layout.key} role="region" aria-label="Предпросмотр карточек категорий" aria-roledescription="карусель" tabIndex={0} data-category-shape={categoryShape} className={`home-category-carousel w-full gap-3 overflow-x-auto overscroll-x-contain pb-2 snap-x snap-mandatory focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary [scrollbar-width:none] [&::-webkit-scrollbar]:hidden ${layout.visibilityClass}`}>
              {paginateHomeCategoryItems(previewCards, layout.columns, categoryRows).map((page, pageIndex) => (
                <div key={`${layout.key}-${pageIndex}`} className="home-category-page grid w-full shrink-0 snap-start gap-3" style={{ gridTemplateColumns: `repeat(${page.columns}, minmax(0, 1fr))`, gridTemplateRows: `repeat(${page.rows}, minmax(0, 1fr))` }}>
                  {page.items.map((item, itemIndex) => <div key={`${pageIndex}-${itemIndex}`} className="min-w-0">{item}</div>)}
                </div>
              ))}
            </div>
          ))}
        </div>
        <p className="mt-3 text-xs leading-relaxed text-muted-foreground">Предпросмотр обновляется сразу. Чтобы применить изменения на витрине, нажмите «Сохранить изменения».</p>
      </section>
      <div className="flex flex-col gap-2">
        {sections.map((section, index) => (
          <div key={section.key} className="flex flex-wrap items-center gap-3 rounded-2xl border border-border/70 bg-background p-3">
            {/* Стрелки; у первого блока «вверх» и у последнего «вниз» отключены */}
            <div className="flex gap-1"><Button type="button" size="icon-sm" variant="ghost" disabled={index === 0} onClick={() => move(index, -1)} aria-label={`Поднять блок «${section.label}»`}><ArrowUp aria-hidden="true" /></Button><Button type="button" size="icon-sm" variant="ghost" disabled={index === sections.length - 1} onClick={() => move(index, 1)} aria-label={`Опустить блок «${section.label}»`}><ArrowDown aria-hidden="true" /></Button></div>
            {/* Название блока: правка обновляет только этот блок */}
            <Input aria-label={`Название блока ${section.key}`} value={section.label} onChange={(event) => setSections((current) => current.map((item) => item.key === section.key ? { ...item, label: event.target.value } : item))} maxLength={80} className="min-w-40 flex-1" />
            {/* Переключатель видимости блока */}
            <label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={section.isActive} onChange={(event) => setSections((current) => current.map((item) => item.key === section.key ? { ...item, isActive: event.target.checked } : item))} className="accent-[var(--store-primary)]" />Показывать</label>
          </div>
        ))}
      </div>
      <Button type="submit" className="rounded-full">Сохранить изменения</Button>
    </form>
  )
}
