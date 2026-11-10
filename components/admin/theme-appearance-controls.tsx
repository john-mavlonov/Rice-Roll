// Компонент работает в браузере: показывает предпросмотр цветов до сохранения
"use client"

import { useState } from "react"
import { Label } from "@/components/ui/label"
import { readableForeground, safeHex } from "@/lib/theme-css"

type Mode = "DEFAULT" | "SOLID" | "GRADIENT"

export type ThemeAppearanceValues = {
  primaryColor: string
  secondaryColor: string
  accentColor: string
  darkPrimaryColor: string
  darkSecondaryColor: string
  darkAccentColor: string
  lightPrimaryForegroundColor: string
  lightSecondaryForegroundColor: string
  lightAccentForegroundColor: string
  darkPrimaryForegroundColor: string
  darkSecondaryForegroundColor: string
  darkAccentForegroundColor: string
  lightCardColor: string
  lightTextColor: string
  darkCardColor: string
  darkTextColor: string
  lightBackgroundMode: string
  lightBackgroundColor: string
  lightBackgroundColor2: string
  lightBackgroundAngle: number
  darkBackgroundMode: string
  darkBackgroundColor: string
  darkBackgroundColor2: string
  darkBackgroundAngle: number
  footerColorLight: string
  footerColorDark: string
  footerTextColorLight: string
  footerTextColorDark: string
  linkHoverColorLight: string
  linkHoverColorDark: string
  defaultTheme: string
  themeToggleEnabled: boolean
}

const colorInputClass = "mt-2 h-12 w-full cursor-pointer rounded-lg border border-input bg-background p-1"
const selectClass = "mt-2 h-10 w-full rounded-lg border border-input bg-background px-3 text-sm"

function toMode(value: string): Mode {
  return value === "SOLID" || value === "GRADIENT" ? value : "DEFAULT"
}

// Поле цвета с подписью
function ColorField({ id, name, label, value, onChange }: { id: string; name: string; label: string; value: string; onChange: (value: string) => void }) {
  return (
    <div>
      <Label htmlFor={id}>{label}</Label>
      <input id={id} type="color" name={name} value={value} onChange={(event) => onChange(event.target.value)} className={colorInputClass} />
    </div>
  )
}

// Блок настройки заднего фона одной темы: обычный, сплошной цвет или градиент
function BackgroundFields({ prefix, title, initial }: { prefix: "light" | "dark"; title: string; initial: { mode: string; color: string; color2: string; angle: number } }) {
  const [mode, setMode] = useState<Mode>(toMode(initial.mode))
  const [color, setColor] = useState(initial.color)
  const [color2, setColor2] = useState(initial.color2)
  const [angle, setAngle] = useState(initial.angle)
  const preview = mode === "GRADIENT" ? `linear-gradient(${angle}deg, ${color}, ${color2})` : mode === "SOLID" ? color : undefined

  return (
    <fieldset className="grid gap-4 rounded-xl border border-border/70 bg-background/60 p-4">
      <legend className="px-1 text-xs font-semibold">{title}</legend>
      <div>
        <Label htmlFor={`${prefix}-bg-mode`}>Тип фона</Label>
        <select id={`${prefix}-bg-mode`} name={`${prefix}BackgroundMode`} value={mode} onChange={(event) => setMode(toMode(event.target.value))} className={selectClass}>
          <option value="DEFAULT">Стандартный фон темы</option>
          <option value="SOLID">Сплошной цвет</option>
          <option value="GRADIENT">Градиент</option>
        </select>
      </div>
      {/* Значения всегда отправляются, чтобы они сохранялись при переключении типа */}
      <div className={mode === "DEFAULT" ? "hidden" : "grid gap-4 sm:grid-cols-2"}>
        <ColorField id={`${prefix}-bg-color`} name={`${prefix}BackgroundColor`} label={mode === "GRADIENT" ? "Начальный цвет" : "Цвет фона"} value={color} onChange={setColor} />
        <div className={mode === "GRADIENT" ? "" : "hidden"}>
          <ColorField id={`${prefix}-bg-color2`} name={`${prefix}BackgroundColor2`} label="Конечный цвет" value={color2} onChange={setColor2} />
        </div>
        {mode !== "GRADIENT" && <input type="hidden" name={`${prefix}BackgroundColor2`} value={color2} />}
        <div className={mode === "GRADIENT" ? "sm:col-span-2" : "hidden"}>
          <Label htmlFor={`${prefix}-bg-angle`}>Направление градиента: {angle}°</Label>
          <input id={`${prefix}-bg-angle`} type="range" name={`${prefix}BackgroundAngle`} min={0} max={360} step={5} value={angle} onChange={(event) => setAngle(Number(event.target.value))} className="mt-3 w-full accent-[var(--store-primary)]" />
        </div>
        {mode !== "GRADIENT" && <input type="hidden" name={`${prefix}BackgroundAngle`} value={angle} />}
      </div>
      {preview && <div aria-hidden="true" className="h-10 rounded-lg border border-border/70" style={{ background: preview }} />}
    </fieldset>
  )
}

function ColorOverrideField({ id, name, label, initial, fallback }: { id: string; name: string; label: string; initial: string; fallback: string }) {
  const [custom, setCustom] = useState(Boolean(initial))
  const [value, setValue] = useState(initial || fallback)

  return (
    <div className="rounded-xl border border-border/70 bg-background/60 p-4">
      <label className="flex items-center gap-2 text-sm font-medium">
        <input type="checkbox" checked={custom} onChange={(event) => setCustom(event.target.checked)} className="size-4 accent-[var(--store-primary)]" />
        {label}
      </label>
      <input type="hidden" name={name} value={custom ? value : ""} />
      {custom ? (
        <div className="mt-3 flex items-center gap-3">
          <Label htmlFor={id} className="sr-only">{label}</Label>
          <input id={id} type="color" value={value} onChange={(event) => setValue(event.target.value)} className="h-10 w-16 cursor-pointer rounded-lg border border-input bg-background p-1" />

        </div>
      ) : <p className="mt-2 text-xs leading-5 text-muted-foreground">Автоматический подбор цвета с сохранением контраста.</p>}
    </div>
  )
}

function FooterColorField({ id, name, label, initial }: { id: string; name: string; label: string; initial: string }) {
  const [custom, setCustom] = useState(Boolean(initial))
  const [value, setValue] = useState(initial || "#183b32")

  return (
    <div className="rounded-xl border border-border/70 bg-background/60 p-4">
      <label className="flex items-center gap-2 text-sm font-medium">
        <input type="checkbox" checked={custom} onChange={(event) => setCustom(event.target.checked)} className="size-4 accent-[var(--store-primary)]" />
        {label}
      </label>
      <input type="hidden" name={name} value={custom ? value : ""} />
      {custom ? (
        <div className="mt-3">
          <Label htmlFor={id} className="sr-only">{label}</Label>
          <input id={id} type="color" value={value} onChange={(event) => setValue(event.target.value)} className="h-10 w-16 cursor-pointer rounded-lg border border-input bg-background p-1" />
        </div>
      ) : <p className="mt-2 text-xs leading-5 text-muted-foreground">Используется основной цвет бренда для этой темы.</p>}
    </div>
  )
}

function LinkHoverColorField({ id, name, initial, fallback }: { id: string; name: string; initial: string; fallback: string }) {
  const [custom, setCustom] = useState(Boolean(initial))
  const [value, setValue] = useState(initial || fallback)
  const label = "Цвет ссылок при наведении и нажатии"

  return (
    <div className="rounded-xl border border-border/70 bg-background/60 p-4">
      <label className="flex items-center gap-2 text-sm font-medium">
        <input type="checkbox" checked={custom} onChange={(event) => setCustom(event.target.checked)} className="size-4 accent-[var(--store-primary)]" />
        Задать свой цвет
      </label>
      <input type="hidden" name={name} value={custom ? value : ""} />
      {custom ? (
        <div className="mt-3">
          <Label htmlFor={id} className="sr-only">{label}</Label>
          <input id={id} type="color" value={value} onChange={(event) => setValue(event.target.value)} className="h-10 w-16 cursor-pointer rounded-lg border border-input bg-background p-1" />
        </div>
      ) : <p className="mt-2 text-xs leading-5 text-muted-foreground">Используется акцентный цвет текущей темы.</p>}
    </div>
  )
}

function ThemeForegroundFields({ prefix, title, values, fallbacks }: {
  prefix: "light" | "dark"
  title: string
  values: { primary: string; secondary: string; accent: string }
  fallbacks: { primary: string; secondary: string; accent: string }
}) {
  return (
    <fieldset className="grid gap-4 rounded-xl border border-border/70 bg-background/60 p-4">
      <legend className="px-1 text-xs font-semibold">{title}</legend>
      <ColorOverrideField id={`${prefix}-primary-foreground`} name={`${prefix}PrimaryForegroundColor`} label="Текст на основном цвете (--primary-foreground)" initial={values.primary} fallback={fallbacks.primary} />
      <ColorOverrideField id={`${prefix}-secondary-foreground`} name={`${prefix}SecondaryForegroundColor`} label="Текст на дополнительном цвете (--secondary-foreground)" initial={values.secondary} fallback={fallbacks.secondary} />
      <ColorOverrideField id={`${prefix}-accent-foreground`} name={`${prefix}AccentForegroundColor`} label="Текст на акцентном цвете (--accent-foreground)" initial={values.accent} fallback={fallbacks.accent} />
    </fieldset>
  )
}

function relativeLuminance(hex: string) {
  const value = Number.parseInt(hex.slice(1), 16)
  const channels = [(value >> 16) & 255, (value >> 8) & 255, value & 255].map((channel) => channel / 255)
  const [red = 0, green = 0, blue = 0] = channels.map((channel) =>
    channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4,
  )
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue
}

function ThemeSurfaceFields({ prefix, title, cardColor, textColor, onCardColorChange, onTextColorChange }: {
  prefix: "light" | "dark"
  title: string
  cardColor: string
  textColor: string
  onCardColorChange: (value: string) => void
  onTextColorChange: (value: string) => void
}) {
  const lighter = Math.max(relativeLuminance(cardColor), relativeLuminance(textColor))
  const darker = Math.min(relativeLuminance(cardColor), relativeLuminance(textColor))
  const contrast = (lighter + 0.05) / (darker + 0.05)
  const hasAccessibleContrast = contrast >= 4.5

  return (
    <fieldset className="grid gap-4 rounded-xl border border-border/70 bg-background/60 p-4">
      <legend className="px-1 text-xs font-semibold">{title}</legend>
      <div className="grid gap-4 sm:grid-cols-2">
        <ColorField id={`${prefix}-card-color`} name={`${prefix}CardColor`} label="Цвет карточек" value={cardColor} onChange={onCardColorChange} />
        <ColorField id={`${prefix}-text-color`} name={`${prefix}TextColor`} label="Основной цвет текста" value={textColor} onChange={onTextColorChange} />
      </div>
      <div className="rounded-xl border border-border/70 p-4" style={{ backgroundColor: cardColor, color: textColor }}>
        <p className="text-sm font-semibold">Пример карточки</p>
        <p className="mt-1 text-sm leading-relaxed">Основной текст на поверхности карточки.</p>
      </div>
      <p role="status" aria-live="polite" className={hasAccessibleContrast ? "text-xs text-muted-foreground" : "text-xs text-destructive"}>
        {hasAccessibleContrast ? `Контраст ${contrast.toFixed(1)}:1.` : `Контраст ${contrast.toFixed(1)}:1 — рекомендуется не ниже 4.5:1.`}
      </p>
    </fieldset>
  )
}

export function ThemeAppearanceControls({ values }: { values: ThemeAppearanceValues }) {
  const [darkColors, setDarkColors] = useState({ primary: values.darkPrimaryColor, secondary: values.darkSecondaryColor, accent: values.darkAccentColor })
  const [lightSurfaceColors, setLightSurfaceColors] = useState({ card: values.lightCardColor, text: values.lightTextColor })
  const [darkSurfaceColors, setDarkSurfaceColors] = useState({ card: values.darkCardColor, text: values.darkTextColor })

  return (
    <div className="grid gap-5">
      {/* Тема витрины */}
      <fieldset className="grid gap-4 rounded-2xl bg-secondary/40 p-4 sm:grid-cols-2">
        <legend className="px-1 text-xs font-semibold">Тема сайта</legend>
        <div>
          <Label htmlFor="default-theme">Тема по умолчанию</Label>
          <select id="default-theme" name="defaultTheme" defaultValue={values.defaultTheme} className={selectClass}>
            <option value="light">Светлая</option>
            <option value="dark">Тёмная</option>
            <option value="system">Как в настройках устройства</option>
          </select>
          <p className="mt-2 text-xs leading-5 text-muted-foreground">Эту тему увидит посетитель при первом заходе.</p>
        </div>
        <label className="flex items-start gap-3 rounded-xl border border-border/70 bg-background/60 p-4 text-sm">
          <input type="checkbox" name="themeToggleEnabled" defaultChecked={values.themeToggleEnabled} className="mt-1 size-4 shrink-0 accent-[var(--store-primary)]" />
          <span>
            <strong>Показывать переключатель тем</strong>
            <span className="mt-1 block text-xs leading-5 text-muted-foreground">Выключите — сайт будет всегда показываться только в теме по умолчанию, без переключателя.</span>
          </span>
        </label>
      </fieldset>

      {/* Цвета бренда для тёмной темы */}
      <fieldset className="grid gap-4 rounded-2xl bg-secondary/40 p-4">
        <legend className="px-1 text-xs font-semibold">Палитра бренда для тёмной темы</legend>
        <div className="grid gap-4 sm:grid-cols-3">
          <ColorField id="dark-primary-color" name="darkPrimaryColor" label="Основной цвет" value={darkColors.primary} onChange={(value) => setDarkColors((current) => ({ ...current, primary: value }))} />
          <ColorField id="dark-secondary-color" name="darkSecondaryColor" label="Дополнительный цвет" value={darkColors.secondary} onChange={(value) => setDarkColors((current) => ({ ...current, secondary: value }))} />
          <ColorField id="dark-accent-color" name="darkAccentColor" label="Акцентный цвет" value={darkColors.accent} onChange={(value) => setDarkColors((current) => ({ ...current, accent: value }))} />
        </div>
      </fieldset>

      {/* Цвет текста на цветах бренда */}
      <fieldset className="grid gap-4 rounded-2xl bg-secondary/40 p-4 lg:grid-cols-2">
        <legend className="px-1 text-xs font-semibold">Цвета текста на цветах бренда</legend>
        <ThemeForegroundFields prefix="light" title="Светлая тема" values={{ primary: values.lightPrimaryForegroundColor, secondary: values.lightSecondaryForegroundColor, accent: values.lightAccentForegroundColor }} fallbacks={{ primary: readableForeground(values.primaryColor), secondary: readableForeground(values.secondaryColor), accent: readableForeground(values.accentColor) }} />
        <ThemeForegroundFields prefix="dark" title="Тёмная тема" values={{ primary: values.darkPrimaryForegroundColor, secondary: values.darkSecondaryForegroundColor, accent: values.darkAccentForegroundColor }} fallbacks={{ primary: "#ffffff", secondary: "#ffffff", accent: "#ffffff" }} />
      </fieldset>

      {/* Карточки и основной текст */}
      <fieldset className="grid gap-4 rounded-2xl bg-secondary/40 p-4 lg:grid-cols-2">
        <legend className="px-1 text-xs font-semibold">Карточки и основной текст</legend>
        <ThemeSurfaceFields prefix="light" title="Светлая тема" cardColor={lightSurfaceColors.card} textColor={lightSurfaceColors.text} onCardColorChange={(card) => setLightSurfaceColors((current) => ({ ...current, card }))} onTextColorChange={(text) => setLightSurfaceColors((current) => ({ ...current, text }))} />
        <ThemeSurfaceFields prefix="dark" title="Тёмная тема" cardColor={darkSurfaceColors.card} textColor={darkSurfaceColors.text} onCardColorChange={(card) => setDarkSurfaceColors((current) => ({ ...current, card }))} onTextColorChange={(text) => setDarkSurfaceColors((current) => ({ ...current, text }))} />
      </fieldset>

      {/* Задний фон */}
      <fieldset className="grid gap-4 rounded-2xl bg-secondary/40 p-4 lg:grid-cols-2">
        <legend className="px-1 text-xs font-semibold">Задний фон сайта</legend>
        <BackgroundFields prefix="light" title="Светлая тема" initial={{ mode: values.lightBackgroundMode, color: values.lightBackgroundColor, color2: values.lightBackgroundColor2, angle: values.lightBackgroundAngle }} />
        <BackgroundFields prefix="dark" title="Тёмная тема" initial={{ mode: values.darkBackgroundMode, color: values.darkBackgroundColor, color2: values.darkBackgroundColor2, angle: values.darkBackgroundAngle }} />
      </fieldset>

      {/* Футер */}
      <fieldset className="grid gap-4 rounded-2xl bg-secondary/40 p-4 lg:grid-cols-2">
        <legend className="px-1 text-xs font-semibold">Цвет футера</legend>
        <fieldset className="grid gap-4 rounded-xl border border-border/70 bg-background/60 p-4">
          <legend className="px-1 text-xs font-semibold">Светлая тема</legend>
          <FooterColorField id="footer-color-light" name="footerColorLight" label="Свой цвет фона" initial={values.footerColorLight} />
          <ColorOverrideField id="footer-text-color-light" name="footerTextColorLight" label="Свой цвет текста (--footer-fg)" initial={values.footerTextColorLight} fallback={readableForeground(safeHex(values.footerColorLight, values.primaryColor))} />
        </fieldset>
        <fieldset className="grid gap-4 rounded-xl border border-border/70 bg-background/60 p-4">
          <legend className="px-1 text-xs font-semibold">Тёмная тема</legend>
          <FooterColorField id="footer-color-dark" name="footerColorDark" label="Свой цвет фона" initial={values.footerColorDark} />
          <ColorOverrideField id="footer-text-color-dark" name="footerTextColorDark" label="Свой цвет текста (--footer-fg)" initial={values.footerTextColorDark} fallback="#ffffff" />
        </fieldset>
      </fieldset>

      <fieldset className="grid gap-4 rounded-2xl bg-secondary/40 p-4 lg:grid-cols-2">
        <legend className="px-1 text-xs font-semibold">Цвет ссылок при наведении и нажатии</legend>
        <fieldset className="grid gap-4 rounded-xl border border-border/70 bg-background/60 p-4">
          <legend className="px-1 text-xs font-semibold">Светлая тема</legend>
          <LinkHoverColorField id="link-hover-light" name="linkHoverColorLight" initial={values.linkHoverColorLight} fallback={values.accentColor} />
        </fieldset>
        <fieldset className="grid gap-4 rounded-xl border border-border/70 bg-background/60 p-4">
          <legend className="px-1 text-xs font-semibold">Тёмная тема</legend>
          <LinkHoverColorField id="link-hover-dark" name="linkHoverColorDark" initial={values.linkHoverColorDark} fallback={values.darkAccentColor} />
        </fieldset>
      </fieldset>
    </div>
  )
}
