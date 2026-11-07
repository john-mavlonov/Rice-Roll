"use client"

import { useActionState, useState } from "react"
import { ChevronDown } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { cn } from "cn"
import { saveThemePalettesAction, type ThemePaletteActionState } from "@/app/admin/theme-actions"
import {
  DEFAULT_THEME_PALETTES,
  normalizeThemeColor,
  THEME_COLOR_SECTIONS,
  themeColorToPickerValue,
  themePaletteToPreviewStyle,
  type ThemeColorToken,
  type ThemeMode,
  type ThemePalette,
  type ThemePalettes,
} from "@/lib/theme-palettes"

const initialActionState: ThemePaletteActionState = { status: "idle", message: "" }

function draftKey(mode: ThemeMode, token: ThemeColorToken) {
  return `${mode}.${token}`
}

function ThemePaletteFields({
  mode,
  palette,
  colorDrafts,
  onColorChange,
  onColorTextChange,
}: {
  mode: ThemeMode
  palette: ThemePalette
  colorDrafts: Record<string, string>
  onColorChange: (token: ThemeColorToken, color: string) => void
  onColorTextChange: (token: ThemeColorToken, color: string) => void
}) {
  return (
    <div className="flex min-w-0 flex-col gap-3">
      {THEME_COLOR_SECTIONS.map((section, sectionIndex) => (
        <details
          key={section.title}
          open={sectionIndex === 0}
          className="group min-w-0 overflow-hidden rounded-2xl border border-border/70 bg-background"
        >
          <summary className="flex cursor-pointer list-none items-center justify-between gap-3 p-4 focus-visible:outline-2 focus-visible:outline-ring">
            <span className="min-w-0 text-sm font-semibold">{section.title}</span>
            <span className="flex shrink-0 items-center gap-2 text-xs text-muted-foreground">
              {section.tokens.length} параметров
              <ChevronDown aria-hidden="true" className="size-4 transition-transform group-open:rotate-180" />
            </span>
          </summary>
          <FieldGroup className="grid min-w-0 grid-cols-1 gap-3 px-3 pb-3 sm:grid-cols-2 2xl:grid-cols-3">
            {section.tokens.map(({ key, label }) => {
              const id = `theme-${mode}-${key}`
              const currentColor = palette[key]
              const fieldKey = draftKey(mode, key)
              const inputValue = colorDrafts[fieldKey] ?? currentColor
              const isInvalid = normalizeThemeColor(inputValue) === null
              const errorId = `${id}-error`

              return (
                <Field
                  key={key}
                  data-invalid={isInvalid}
                  className="min-w-0 rounded-xl border border-border/70 bg-card p-3"
                >
                  <FieldLabel htmlFor={id} className="min-h-10 text-sm leading-5">{label}</FieldLabel>
                  <div className="flex min-w-0 items-center gap-2">
                    <input
                      type="color"
                      value={themeColorToPickerValue(currentColor)}
                      onChange={(event) => onColorChange(key, event.currentTarget.value.toUpperCase())}
                      aria-label={`Выбрать цвет: ${label}`}
                      className="size-11 shrink-0 cursor-pointer rounded-lg border border-input bg-background p-1"
                    />
                    <Input
                      id={id}
                      type="text"
                      value={inputValue}
                      onChange={(event) => onColorTextChange(key, event.currentTarget.value)}
                      autoCapitalize="off"
                      autoComplete="off"
                      spellCheck={false}
                      placeholder="#F2A900 или rgb(242, 169, 0)"
                      aria-invalid={isInvalid}
                      aria-describedby={isInvalid ? errorId : undefined}
                      className="min-w-0 flex-1 font-mono text-xs"
                    />
                  </div>
                  {isInvalid && (
                    <FieldError id={errorId}>Введите HEX или RGB, например #F2A900 или rgb(242, 169, 0).</FieldError>
                  )}
                </Field>
              )
            })}
          </FieldGroup>
        </details>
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
  const [colorDrafts, setColorDrafts] = useState<Record<string, string>>({})
  const [activeMode, setActiveMode] = useState<ThemeMode>("light")
  const [state, formAction, isPending] = useActionState(saveThemePalettesAction, initialActionState)
  const invalidColorCount = Object.values(colorDrafts).filter((color) => normalizeThemeColor(color) === null).length

  function updateColor(mode: ThemeMode, token: ThemeColorToken, color: string) {
    const normalizedColor = normalizeThemeColor(color)
    if (!normalizedColor) return

    setPalettes((current) => ({
      ...current,
      [mode]: { ...current[mode], [token]: normalizedColor },
    }))
    setColorDrafts((current) => ({ ...current, [draftKey(mode, token)]: normalizedColor }))
  }

  function updateColorText(mode: ThemeMode, token: ThemeColorToken, value: string) {
    const normalizedColor = normalizeThemeColor(value)
    setColorDrafts((current) => ({ ...current, [draftKey(mode, token)]: normalizedColor ?? value }))
    if (!normalizedColor) return

    setPalettes((current) => ({
      ...current,
      [mode]: { ...current[mode], [token]: normalizedColor },
    }))
  }

  function resetActivePalette() {
    setPalettes((current) => ({
      ...current,
      [activeMode]: { ...DEFAULT_THEME_PALETTES[activeMode] },
    }))
    setColorDrafts((current) => {
      const next = { ...current }
      for (const token of Object.keys(DEFAULT_THEME_PALETTES[activeMode]) as ThemeColorToken[]) {
        delete next[draftKey(activeMode, token)]
      }
      return next
    })
  }

  return (
    <section className="mb-6 min-w-0 rounded-3xl border border-border/70 bg-card p-4 sm:p-6">
      <header className="mb-5">
        <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">ЦВЕТОВАЯ СИСТЕМА</p>
        <h2 className="font-display mt-2 text-2xl">Все цвета сайта</h2>
        <p className="mt-2 max-w-3xl text-sm leading-relaxed text-muted-foreground">
          Настройте каждый цвет отдельно для светлой и тёмной темы. Можно выбрать его палитрой или ввести HEX / RGB.
        </p>
      </header>

      <form action={formAction} className="flex min-w-0 flex-col gap-5">
        <input type="hidden" name="palettes" value={JSON.stringify(palettes)} />

        <Tabs
          value={activeMode}
          onValueChange={(value) => {
            if (value === "light" || value === "dark") setActiveMode(value)
          }}
          className="min-w-0 w-full"
        >
          <TabsList className="w-fit max-w-full self-start">
            <TabsTrigger value="light" className="flex-none px-3 text-xs">Светлая тема</TabsTrigger>
            <TabsTrigger value="dark" className="flex-none px-3 text-xs">Тёмная тема</TabsTrigger>
          </TabsList>
          <TabsContent value="light" className="mt-4 min-w-0">
            <ThemePaletteFields
              mode="light"
              palette={palettes.light}
              colorDrafts={colorDrafts}
              onColorChange={(token, color) => updateColor("light", token, color)}
              onColorTextChange={(token, color) => updateColorText("light", token, color)}
            />
          </TabsContent>
          <TabsContent value="dark" className="mt-4 min-w-0">
            <ThemePaletteFields
              mode="dark"
              palette={palettes.dark}
              colorDrafts={colorDrafts}
              onColorChange={(token, color) => updateColor("dark", token, color)}
              onColorTextChange={(token, color) => updateColorText("dark", token, color)}
            />
          </TabsContent>
        </Tabs>

        <div className="flex min-w-0 flex-col gap-3">
          <h3 className="text-sm font-medium">Предпросмотр выбранной темы</h3>
          <ThemePreview mode={activeMode} palette={palettes[activeMode]} />
        </div>

        <div className="flex min-w-0 flex-col gap-3 border-t border-border/70 pt-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0 text-sm" aria-live="polite">
            {state.message ? (
              <p role={state.status === "error" ? "alert" : "status"} className={cn(state.status === "error" ? "text-destructive" : "text-muted-foreground")}>
                {state.message}
              </p>
            ) : invalidColorCount > 0 ? (
              <p role="alert" className="text-destructive">Исправьте некорректные значения цвета перед сохранением.</p>
            ) : (
              <p className="text-muted-foreground">Изменения применяются отдельно для каждой темы.</p>
            )}
          </div>
          <div className="grid w-full grid-cols-1 gap-2 sm:w-auto sm:grid-cols-2">
            <Button type="button" variant="outline" onClick={resetActivePalette} disabled={isPending} className="w-full">
              Вернуть пример
            </Button>
            <Button type="submit" disabled={isPending || invalidColorCount > 0} className="w-full">
              {isPending ? "Сохраняем…" : "Сохранить цвета"}
            </Button>
          </div>
        </div>
      </form>
    </section>
  )
}
