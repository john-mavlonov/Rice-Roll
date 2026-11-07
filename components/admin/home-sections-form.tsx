// Компонент интерактивный: работает в браузере
"use client"

// Хук состояния
import { useState } from "react"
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
export function HomeSectionsForm({ initialSections, initialCategoryRows }: { initialSections: Section[]; initialCategoryRows: number }) {
  // Список блоков, отсортированный по порядку
  const [sections, setSections] = useState(() => [...initialSections].sort((a, b) => a.sortOrder - b.sortOrder))
  // Число рядов в горизонтальной ленте категорий
  const [categoryRows, setCategoryRows] = useState(initialCategoryRows)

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
    <form action={saveHomeSectionsAction} className="space-y-4">
      {/* Весь список уходит на сервер одним скрытым полем в формате JSON */}
      <input type="hidden" name="sections" value={JSON.stringify(sections.map((section, sortOrder) => ({ ...section, sortOrder })))} />
      <div className="flex flex-col gap-3 rounded-2xl border border-border/70 bg-background p-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <label htmlFor="home-category-rows" className="text-sm font-medium">Количество строк категорий</label>
          <p className="mt-1 text-xs leading-relaxed text-muted-foreground">Карточки будут прокручиваться по горизонтали.</p>
        </div>
        <select id="home-category-rows" name="categoryRows" value={categoryRows} onChange={(event) => setCategoryRows(Number(event.target.value))} className="h-10 rounded-xl border border-input bg-background px-3 text-sm text-foreground sm:w-40">
          <option value={1}>1 ряд</option>
          <option value={2}>2 ряда</option>
          <option value={3}>3 ряда</option>
        </select>
      </div>
      <div className="space-y-2">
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
