import type { CSSProperties } from "react"

export const THEME_COLOR_TOKENS = [
  "background",
  "foreground",
  "card",
  "card-foreground",
  "popover",
  "popover-foreground",
  "primary",
  "primary-foreground",
  "secondary",
  "secondary-foreground",
  "muted",
  "muted-foreground",
  "accent",
  "accent-foreground",
  "destructive",
  "border",
  "input",
  "ring",
  "chart-1",
  "chart-2",
  "chart-3",
  "chart-4",
  "chart-5",
  "sidebar",
  "sidebar-foreground",
  "sidebar-primary",
  "sidebar-primary-foreground",
  "sidebar-accent",
  "sidebar-accent-foreground",
  "sidebar-border",
  "sidebar-ring",
  "store-primary",
  "store-secondary",
  "store-accent",
  "hero-overlay",
  "hero-foreground",
] as const

export type ThemeColorToken = (typeof THEME_COLOR_TOKENS)[number]
export type ThemeMode = "light" | "dark"
export type ThemePalette = Record<ThemeColorToken, string>
export type ThemePalettes = Record<ThemeMode, ThemePalette>

export const THEME_COLOR_SECTIONS: {
  title: string
  tokens: { key: ThemeColorToken; label: string }[]
}[] = [
  {
    title: "Фон и текст",
    tokens: [
      { key: "background", label: "Фон сайта" },
      { key: "foreground", label: "Основной текст" },
      { key: "card", label: "Фон карточек" },
      { key: "card-foreground", label: "Текст карточек" },
      { key: "popover", label: "Всплывающие панели" },
      { key: "popover-foreground", label: "Текст панелей" },
    ],
  },
  {
    title: "Кнопки и элементы управления",
    tokens: [
      { key: "primary", label: "Основной цвет" },
      { key: "primary-foreground", label: "Текст на основном" },
      { key: "secondary", label: "Вторичный цвет" },
      { key: "secondary-foreground", label: "Текст на вторичном" },
      { key: "muted", label: "Приглушённая поверхность" },
      { key: "muted-foreground", label: "Приглушённый текст" },
      { key: "accent", label: "Акцент" },
      { key: "accent-foreground", label: "Текст на акценте" },
      { key: "destructive", label: "Ошибки и удаление" },
      { key: "border", label: "Рамки" },
      { key: "input", label: "Поля ввода" },
      { key: "ring", label: "Фокус и выделение" },
    ],
  },
  {
    title: "Графики",
    tokens: [
      { key: "chart-1", label: "Цвет графика 1" },
      { key: "chart-2", label: "Цвет графика 2" },
      { key: "chart-3", label: "Цвет графика 3" },
      { key: "chart-4", label: "Цвет графика 4" },
      { key: "chart-5", label: "Цвет графика 5" },
    ],
  },
  {
    title: "Боковая панель",
    tokens: [
      { key: "sidebar", label: "Фон панели" },
      { key: "sidebar-foreground", label: "Текст панели" },
      { key: "sidebar-primary", label: "Основной цвет панели" },
      { key: "sidebar-primary-foreground", label: "Текст основного цвета" },
      { key: "sidebar-accent", label: "Акцент панели" },
      { key: "sidebar-accent-foreground", label: "Текст акцента панели" },
      { key: "sidebar-border", label: "Рамки панели" },
      { key: "sidebar-ring", label: "Фокус панели" },
    ],
  },
  {
    title: "Витрина и фотографии",
    tokens: [
      { key: "store-primary", label: "Основной цвет витрины" },
      { key: "store-secondary", label: "Вторичный цвет витрины" },
      { key: "store-accent", label: "Акцент витрины" },
      { key: "hero-overlay", label: "Затемнение фотографий" },
      { key: "hero-foreground", label: "Текст на фотографиях" },
    ],
  },
]

export const DEFAULT_THEME_PALETTES: ThemePalettes = {
  light: {
    background: "#F9E6A8",
    foreground: "#4D2A00",
    card: "#F9E6A8",
    "card-foreground": "#4D2A00",
    popover: "#F9E6A8",
    "popover-foreground": "#4D2A00",
    primary: "#4D2A00",
    "primary-foreground": "#F9E6A8",
    secondary: "#F2A900",
    "secondary-foreground": "#4D2A00",
    muted: "#F9E6A8",
    "muted-foreground": "#4D2A00",
    accent: "#F2A900",
    "accent-foreground": "#4D2A00",
    destructive: "#9F2D20",
    border: "#CC6F00",
    input: "#CC6F00",
    ring: "#CC6F00",
    "chart-1": "#CC6F00",
    "chart-2": "#F2A900",
    "chart-3": "#4D2A00",
    "chart-4": "#F9E6A8",
    "chart-5": "#9F2D20",
    sidebar: "#F9E6A8",
    "sidebar-foreground": "#4D2A00",
    "sidebar-primary": "#4D2A00",
    "sidebar-primary-foreground": "#F9E6A8",
    "sidebar-accent": "#F2A900",
    "sidebar-accent-foreground": "#4D2A00",
    "sidebar-border": "#CC6F00",
    "sidebar-ring": "#CC6F00",
    "store-primary": "#4D2A00",
    "store-secondary": "#F9E6A8",
    "store-accent": "#F2A900",
    "hero-overlay": "#4D2A00",
    "hero-foreground": "#F9E6A8",
  },
  dark: {
    background: "#4D2A00",
    foreground: "#F9E6A8",
    card: "#4D2A00",
    "card-foreground": "#F9E6A8",
    popover: "#4D2A00",
    "popover-foreground": "#F9E6A8",
    primary: "#F2A900",
    "primary-foreground": "#4D2A00",
    secondary: "#F2A900",
    "secondary-foreground": "#4D2A00",
    muted: "#4D2A00",
    "muted-foreground": "#F9E6A8",
    accent: "#F2A900",
    "accent-foreground": "#4D2A00",
    destructive: "#F2A900",
    border: "#CC6F00",
    input: "#F2A900",
    ring: "#F9E6A8",
    "chart-1": "#F9E6A8",
    "chart-2": "#F2A900",
    "chart-3": "#CC6F00",
    "chart-4": "#4D2A00",
    "chart-5": "#9F2D20",
    sidebar: "#4D2A00",
    "sidebar-foreground": "#F9E6A8",
    "sidebar-primary": "#F2A900",
    "sidebar-primary-foreground": "#4D2A00",
    "sidebar-accent": "#F2A900",
    "sidebar-accent-foreground": "#4D2A00",
    "sidebar-border": "#CC6F00",
    "sidebar-ring": "#F9E6A8",
    "store-primary": "#F2A900",
    "store-secondary": "#4D2A00",
    "store-accent": "#F2A900",
    "hero-overlay": "#4D2A00",
    "hero-foreground": "#F9E6A8",
  },
}

const hexColorPattern = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i
const rgbColorPattern = /^rgb\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})\s*\)$/i

export function normalizeThemeColor(value: string): string | null {
  const trimmedValue = value.trim()
  const hexMatch = trimmedValue.match(hexColorPattern)

  if (hexMatch) {
    const digits = hexMatch[1].length === 3
      ? [...hexMatch[1]].map((digit) => `${digit}${digit}`).join("")
      : hexMatch[1]
    return `#${digits.toUpperCase()}`
  }

  const rgbMatch = trimmedValue.match(rgbColorPattern)
  if (!rgbMatch) return null

  const channels = rgbMatch.slice(1).map(Number)
  if (channels.some((channel) => channel < 0 || channel > 255)) return null
  return `rgb(${channels.join(", ")})`
}

export function themeColorToPickerValue(value: string): string {
  const normalizedColor = normalizeThemeColor(value)
  if (!normalizedColor) return "#000000"
  if (normalizedColor.startsWith("#")) return normalizedColor

  const rgbMatch = normalizedColor.match(rgbColorPattern)
  if (!rgbMatch) return "#000000"

  const hexChannels = rgbMatch.slice(1).map((channel) => Number(channel).toString(16).padStart(2, "0"))
  return `#${hexChannels.join("")}`.toUpperCase()
}

function asRecord(value: unknown): Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {}
}

function normalizePalette(value: unknown, fallback: ThemePalette): ThemePalette {
  const record = asRecord(value)
  return Object.fromEntries(
    THEME_COLOR_TOKENS.map((token) => {
      const color = record[token]
      return [token, typeof color === "string" ? normalizeThemeColor(color) ?? fallback[token] : fallback[token]]
    }),
  ) as ThemePalette
}

export function normalizeThemePalettes(value: unknown): ThemePalettes {
  const record = asRecord(value)
  return {
    light: normalizePalette(record.light, DEFAULT_THEME_PALETTES.light),
    dark: normalizePalette(record.dark, DEFAULT_THEME_PALETTES.dark),
  }
}

export function themePalettesToRootStyle(palettes: ThemePalettes): CSSProperties {
  const style: Record<string, string> = {}
  for (const mode of ["light", "dark"] as const) {
    for (const token of THEME_COLOR_TOKENS) {
      style[`--palette-${mode}-${token}`] = palettes[mode][token]
    }
  }
  return style as CSSProperties
}

export function themePaletteToPreviewStyle(palette: ThemePalette): CSSProperties {
  const style: Record<string, string> = {}
  for (const token of THEME_COLOR_TOKENS) {
    style[`--${token}`] = palette[token]
  }
  return style as CSSProperties
}
