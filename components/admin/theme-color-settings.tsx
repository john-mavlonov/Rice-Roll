"use client"

import { useActionState, useState } from "react"
import { Button } from "@/components/ui/button"
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { cn } from "cn"
import { saveThemePalettesAction, type ThemePaletteActionState } from "@/app/admin/theme-actions"
import {
  DEFAULT_THEME_PALETTES,
  THEME_COLOR_SECTIONS,
  themePaletteToPreviewStyle,
  type ThemeColorToken,
  type ThemeMode,
  type ThemePalette,
  type ThemePalettes,
} from "@/lib/theme-palettes"

const initialActionState: ThemePaletteActionState = { status: "idle", message: "" }

function ThemePaletteFields({
  mode,
  palette,
  onColorChange,
}: {
  mode: ThemeMode
  palette: ThemePalette
  onColorChange: (token: ThemeColorToken, color: string) => void
}) {
  return (
    <div className="flex flex-col gap-5">
      {THEME_COLOR_SECTIONS.map((section) => (
        <fieldset key={section.title} className="rounded-2xl border border-border/70 p-4">
          <legend className="px-2 text-sm font-medium">{section.title}</legend>
          <FieldGroup className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {section.tokens.map(({ key, label }) => {
              const id = `theme-${mode}-${key}`
              const color = palette[key]

              return (
                <Field key={key} className="min-w-0 rounded-xl border border-border/70 bg-background p-3">
                  <FieldLabel htmlFor={id} className="min-h-8 text-xs leading-4">{label}</FieldLabel>
                  <div className="flex items-center gap-2">
                    <input
                      id={id}
                      type="color"
                      value={color}
                      onChange={(event) => onColorChange(key, event.currentTarget.value.toUpperCase())}
                      className="size-11 shrink-0 cursor-pointer rounded-lg border border-input bg-background p-1"
                    />
                    <output htmlFor={id} className="min-w-0 truncate font-mono text-xs text-muted-foreground">
                      {color}
                    </output>
                  </div>
                </Field>
              )
            })}
          </FieldGroup>
        </fieldset>
      ))}
    </div>
  )
}

function ThemePreview({ mode, palette }: { mode: ThemeMode; palette: ThemePalette }) {
  return (
    <div
      className={cn("rounded-2xl border border-border bg-background p-4 text-foreground", mode === "dark" && "dark")}
      style={{ ...themePaletteToPreviewStyle(palette), colorScheme: mode }}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs text-muted-foreground">ПРЕДПРОСМОТР · {mode === "light" ? "СВЕТЛАЯ ТЕМА" : "ТЁМНАЯ ТЕМА"}</p>
          <h3 className="font-display mt-1 text-lg">Цвета интерфейса</h3>
        </div>
        <span className="rounded-full bg-accent px-3 py-1 text-xs font-medium text-accent-foreground">Акцент</span>
      </div>
      <p className="mt-3 text-sm leading-relaxed text-muted-foreground">Карточки, текст и кнопки используют те же переменные, что и сайт.</p>
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <Button type="button">Основное действие</Button>
        <span className="rounded-lg border border-border bg-card px-3 py-2 text-xs text-card-foreground">Поверхность карточки</span>
      </div>
    </div>
  )
}

export function ThemeColorSettings({ initialPalettes }: { initialPalettes: ThemePalettes }) {
  const [palettes, setPalettes] = useState<ThemePalettes>(() => ({
    light: { ...initialPalettes.light },
    dark: { ...initialPalettes.dark },
  }))
  const [activeMode, setActiveMode] = useState<ThemeMode>("light")
  const [state, formAction, isPending] = useActionState(saveThemePalettesAction, initialActionState)

  function updateColor(mode: ThemeMode, token: ThemeColorToken, color: string) {
    setPalettes((current) => ({
      ...current,
      [mode]: { ...current[mode], [token]: color },
    }))
  }

  function resetActivePalette() {
    setPalettes((current) => ({
      ...current,
      [activeMode]: { ...DEFAULT_THEME_PALETTES[activeMode] },
    }))
  }

  return (
    <section className="mb-6 rounded-3xl border border-border/70 bg-card p-5 sm:p-7">
      <header className="mb-6">
        <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">ЦВЕТОВАЯ СИСТЕМА</p>
        <h2 className="font-display mt-2 text-2xl">Все цвета сайта</h2>
        <p className="mt-2 max-w-3xl text-sm leading-relaxed text-muted-foreground">
          Настройте каждый цветовой токен отдельно для светлой и тёмной темы. Пример основан на F9E6A8, F2A900, CC6F00 и 4D2A00.
        </p>
      </header>

      <form action={formAction} className="flex flex-col gap-6">
        <input type="hidden" name="palettes" value={JSON.stringify(palettes)} />

        <Tabs
          value={activeMode}
          onValueChange={(value) => {
            if (value === "light" || value === "dark") setActiveMode(value)
          }}
          className="w-full"
        >
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="light">Светлая тема</TabsTrigger>
            <TabsTrigger value="dark">Тёмная тема</TabsTrigger>
          </TabsList>
          <TabsContent value="light" className="mt-5">
            <ThemePaletteFields mode="light" palette={palettes.light} onColorChange={(token, color) => updateColor("light", token, color)} />
          </TabsContent>
          <TabsContent value="dark" className="mt-5">
            <ThemePaletteFields mode="dark" palette={palettes.dark} onColorChange={(token, color) => updateColor("dark", token, color)} />
          </TabsContent>
        </Tabs>

        <div className="flex flex-col gap-3">
          <h3 className="text-sm font-medium">Предпросмотр выбранной темы</h3>
          <ThemePreview mode={activeMode} palette={palettes[activeMode]} />
        </div>

        <div className="flex flex-col gap-3 border-t border-border/70 pt-5 sm:flex-row sm:items-center sm:justify-between">
          {state.message ? (
            <p aria-live="polite" role={state.status === "error" ? "alert" : "status"} className={cn("text-sm", state.status === "error" ? "text-destructive" : "text-muted-foreground")}>
              {state.message}
            </p>
          ) : <span className="text-xs text-muted-foreground">Изменения сохраняются для обеих тем.</span>}
          <div className="flex flex-col gap-2 sm:flex-row">
            <Button type="button" variant="outline" onClick={resetActivePalette} disabled={isPending}>
              Вернуть пример
            </Button>
            <Button type="submit" disabled={isPending}>
              {isPending ? "Сохраняем…" : "Сохранить цвета"}
            </Button>
          </div>
        </div>
      </form>
    </section>
  )
}
