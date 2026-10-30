"use client"

import { useState } from "react"
import { ArrowDown, ArrowUp } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { saveHomeSectionsAction } from "@/app/admin/actions"

type Section = { key: string; label: string; isActive: boolean; sortOrder: number }

export function HomeSectionsForm({ initialSections }: { initialSections: Section[] }) {
  const [sections, setSections] = useState(() => [...initialSections].sort((a, b) => a.sortOrder - b.sortOrder))

  const move = (index: number, direction: -1 | 1) => {
    const target = index + direction
    if (target < 0 || target >= sections.length) return
    setSections((current) => {
      const next = [...current]
      ;[next[index], next[target]] = [next[target], next[index]]
      return next.map((section, sortOrder) => ({ ...section, sortOrder }))
    })
  }

  return (
    <form action={saveHomeSectionsAction} className="space-y-4">
      <input type="hidden" name="sections" value={JSON.stringify(sections.map((section, sortOrder) => ({ ...section, sortOrder })))} />
      <div className="space-y-2">
        {sections.map((section, index) => (
          <div key={section.key} className="flex flex-wrap items-center gap-3 rounded-2xl border border-border/70 bg-background p-3">
            <div className="flex gap-1"><Button type="button" size="icon-sm" variant="ghost" disabled={index === 0} onClick={() => move(index, -1)} aria-label={`Поднять блок «${section.label}»`}><ArrowUp aria-hidden="true" /></Button><Button type="button" size="icon-sm" variant="ghost" disabled={index === sections.length - 1} onClick={() => move(index, 1)} aria-label={`Опустить блок «${section.label}»`}><ArrowDown aria-hidden="true" /></Button></div>
            <Input aria-label={`Название блока ${section.key}`} value={section.label} onChange={(event) => setSections((current) => current.map((item) => item.key === section.key ? { ...item, label: event.target.value } : item))} maxLength={80} className="min-w-40 flex-1" />
            <label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={section.isActive} onChange={(event) => setSections((current) => current.map((item) => item.key === section.key ? { ...item, isActive: event.target.checked } : item))} className="accent-[var(--store-primary)]" />Показывать</label>
          </div>
        ))}
      </div>
      <Button type="submit" className="rounded-full">Сохранить блоки</Button>
    </form>
  )
}
