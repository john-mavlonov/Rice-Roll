"use client"

import { useActionState, useState } from "react"
import { saveBrandPaletteAction } from "@/app/admin/actions"
import { Label } from "@/components/ui/label"

const initialPaletteState: { status: "idle" | "success" | "error"; message: string } = { status: "idle", message: "" }

type BrandPalette = {
  id: string
  name: string
  primaryColor: string
  secondaryColor: string
  accentColor: string
}

type PaletteColors = Pick<BrandPalette, "primaryColor" | "secondaryColor" | "accentColor">

export function BrandPaletteControls({
  initialColors,
  palettes,
}: {
  initialColors: PaletteColors
  palettes: BrandPalette[]
}) {
  const [colors, setColors] = useState(initialColors)
  const [state, formAction, isPending] = useActionState(saveBrandPaletteAction, initialPaletteState)

  function updateColor(key: keyof PaletteColors, value: string) {
    setColors((current) => ({ ...current, [key]: value }))
  }

  return (
    <fieldset className="grid gap-5 rounded-2xl bg-secondary/40 p-4">
      <legend className="px-1 text-xs font-semibold">Палитра бренда</legend>
      <div className="grid gap-4 sm:grid-cols-3">
        <div>
          <Label htmlFor="primary-color">Основной цвет</Label>
          <input id="primary-color" type="color" name="primaryColor" value={colors.primaryColor} onChange={(event) => updateColor("primaryColor", event.target.value)} className="mt-2 h-12 w-full cursor-pointer rounded-lg border border-input bg-background p-1" />
        </div>
        <div>
          <Label htmlFor="secondary-color">Дополнительный цвет</Label>
          <input id="secondary-color" type="color" name="secondaryColor" value={colors.secondaryColor} onChange={(event) => updateColor("secondaryColor", event.target.value)} className="mt-2 h-12 w-full cursor-pointer rounded-lg border border-input bg-background p-1" />
        </div>
        <div>
          <Label htmlFor="accent-color">Акцентный цвет</Label>
          <input id="accent-color" type="color" name="accentColor" value={colors.accentColor} onChange={(event) => updateColor("accentColor", event.target.value)} className="mt-2 h-12 w-full cursor-pointer rounded-lg border border-input bg-background p-1" />
        </div>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
        <div className="flex-1">
          <Label htmlFor="brand-palette-name">Название новой палитры</Label>
          <input id="brand-palette-name" name="brandPaletteName" maxLength={40} placeholder="Например, вечерняя" className="mt-2 h-10 w-full rounded-lg border border-input bg-background px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring" />
        </div>
        <button type="submit" formAction={formAction} formNoValidate disabled={isPending} className="inline-flex h-10 items-center justify-center rounded-full bg-primary px-4 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50">
          {isPending ? "Сохраняем…" : "Сохранить палитру"}
        </button>
      </div>
      {state.message && <p aria-live="polite" className={`text-xs leading-5 ${state.status === "error" ? "text-destructive" : "text-muted-foreground"}`}>{state.message}</p>}

      <div className="border-t border-border/70 pt-4">
        <h3 className="text-sm font-medium">Сохранённые палитры</h3>
        {palettes.length ? (
          <ul className="mt-3 flex flex-wrap gap-2">
            {palettes.map((palette) => (
              <li key={palette.id}>
                <button type="button" onClick={() => setColors(palette)} aria-label={`Применить палитру ${palette.name}`} className="inline-flex items-center gap-2 rounded-full border border-border bg-background px-3 py-2 text-xs transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                  <span aria-hidden="true" className="flex gap-0.5">
                    <span className="size-3 rounded-full border border-border/60" style={{ backgroundColor: palette.primaryColor }} />
                    <span className="size-3 rounded-full border border-border/60" style={{ backgroundColor: palette.secondaryColor }} />
                    <span className="size-3 rounded-full border border-border/60" style={{ backgroundColor: palette.accentColor }} />
                  </span>
                  {palette.name}
                </button>
              </li>
            ))}
          </ul>
        ) : <p className="mt-2 text-xs leading-5 text-muted-foreground">Сохраните выбранные три цвета — палитра останется доступна после перезагрузки.</p>}
      </div>
    </fieldset>
  )
}
