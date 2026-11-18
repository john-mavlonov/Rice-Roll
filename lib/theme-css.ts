// Тип публичных настроек магазина
import type { PublicStoreSettings } from "@/lib/storefront"

// Режимы фона страницы
export type BackgroundMode = "DEFAULT" | "SOLID" | "GRADIENT"
// Допустимые темы по умолчанию
export type DefaultTheme = "light" | "dark" | "system"

// Принимает только #rrggbb; иначе возвращает запасной цвет
export function safeHex(value: string | null | undefined, fallback: string) {
  const trimmed = (value ?? "").trim()
  return /^#[\da-f]{6}$/i.test(trimmed) ? trimmed.toLowerCase() : fallback
}

// Разбирает #rrggbb на каналы 0–255
function parse(hex: string) {
  const value = Number.parseInt(hex.slice(1), 16)
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255] as const
}

// Смешивает два цвета: ratio — доля второго цвета
function mix(a: string, b: string, ratio: number) {
  const [ar, ag, ab] = parse(a)
  const [br, bg, bb] = parse(b)
  const channel = (from: number, to: number) => Math.round(from + (to - from) * ratio).toString(16).padStart(2, "0")
  return `#${channel(ar, br)}${channel(ag, bg)}${channel(ab, bb)}`
}

// Выбирает чёрный или белый цвет текста с лучшим контрастом на заданном фоне
export function readableForeground(hex: string) {
  const channels = parse(safeHex(hex, "#000000")).map((channel) => channel / 255)
  const [red = 0, green = 0, blue = 0] = channels.map((channel) =>
    channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4,
  )
  const luminance = 0.2126 * red + 0.7152 * green + 0.0722 * blue
  return (luminance + 0.05) / 0.05 >= 1.05 / (luminance + 0.05) ? "#000000" : "#ffffff"
}

// Угол градиента ограничиваем диапазоном 0–360
function safeAngle(value: number) {
  return Number.isFinite(value) ? Math.min(360, Math.max(0, Math.round(value))) : 160
}

// Безопасное значение режима фона
export function safeBackgroundMode(value: string): BackgroundMode {
  return value === "SOLID" || value === "GRADIENT" ? value : "DEFAULT"
}

// Безопасное значение темы по умолчанию
export function safeDefaultTheme(value: string): DefaultTheme {
  return value === "dark" || value === "system" ? value : "light"
}

type ThemeInput = {
  primary: string
  secondary: string
  accent: string
  card: string
  text: string
  backgroundMode: BackgroundMode
  background: string
  background2: string
  angle: number
  footer: string
  footerText: string
  linkHoverColor: string
  primaryForeground: string
  secondaryForeground: string
  accentForeground: string
  dark: boolean
}

function foregroundColor(value: string, background: string, dark: boolean) {
  const fallback = dark ? "#ffffff" : readableForeground(background)
  return value ? safeHex(value, fallback) : fallback
}

// Собирает набор CSS-переменных для одной темы
function themeDeclarations(input: ThemeInput) {
  const { primary, secondary, accent, card, text, dark } = input
  const footerBg = input.footer || primary
  const primaryForeground = foregroundColor(input.primaryForeground, primary, dark)
  const secondaryForeground = foregroundColor(input.secondaryForeground, dark ? primary : secondary, dark)
  const accentForeground = foregroundColor(input.accentForeground, accent, dark)
  const footerForeground = foregroundColor(input.footerText, footerBg, dark)
  const linkHoverColor = input.linkHoverColor ? safeHex(input.linkHoverColor, accent) : accent
  const lines = [
    `--store-primary:${primary}`,
    `--store-secondary:${secondary}`,
    `--store-accent:${accent}`,
    `--primary:${primary}`,
    `--primary-foreground:${primaryForeground}`,
    `--secondary:${dark ? primary : secondary}`,
    `--secondary-foreground:${secondaryForeground}`,
    `--accent:${accent}`,
    `--accent-foreground:${accentForeground}`,
    `--foreground:${text}`,
    `--card:${card}`,
    `--card-foreground:${text}`,
    `--ring:${primary}`,
    `--footer-bg:${footerBg}`,
    `--footer-fg:${footerForeground}`,
    `--store-link-hover:${linkHoverColor}`,
  ]

  if (input.backgroundMode !== "DEFAULT") {
    // Для градиента опорным считаем средний цвет, чтобы приглушённые элементы читались на всём фоне
    const base = input.backgroundMode === "GRADIENT" ? mix(input.background, input.background2, 0.5) : input.background
    const ink = readableForeground(base) === "#000000" ? "#17211d" : "#f6f3ec"
    const popover = dark ? footerBg : card
    lines.push(
      `--background:${base}`,
      `--popover:${popover}`,
      `--popover-foreground:${dark ? "#ffffff" : ink}`,
      `--muted:${mix(base, ink, 0.07)}`,
      `--muted-foreground:${mix(base, ink, 0.62)}`,
      `--border:${mix(base, ink, 0.16)}`,
      `--input:${mix(base, ink, 0.2)}`,
    )
  } else if (dark) {
    lines.push(
      `--popover:${footerBg}`,
      `--popover-foreground:#ffffff`,
    )
  }

  return lines.join(";")
}

// Правило для градиентного фона на всей странице
function gradientRule(selector: string, input: ThemeInput) {
  if (input.backgroundMode === "DEFAULT") return ""
  const background =
    input.backgroundMode === "GRADIENT"
      ? `linear-gradient(${input.angle}deg,${input.background},${input.background2})`
      : input.background
  return `${selector}{background-color:${input.background};background-image:${input.backgroundMode === "GRADIENT" ? background : "none"};background-attachment:fixed;background-repeat:no-repeat;background-size:cover}${selector} body,${selector} #store-brand-root,${selector} #admin-brand-root{background:transparent}`
}

// Готовый CSS обеих тем для вставки в <style>; значения предварительно проверены
export function getStoreThemeCss(settings: PublicStoreSettings) {
  const light: ThemeInput = {
    primary: safeHex(settings.primaryColor, "#183b32"),
    secondary: safeHex(settings.secondaryColor, "#f3eee5"),
    accent: safeHex(settings.accentColor, "#d87958"),
    primaryForeground: settings.lightPrimaryForegroundColor,
    secondaryForeground: settings.lightSecondaryForegroundColor,
    accentForeground: settings.lightAccentForegroundColor,
    card: safeHex(settings.lightCardColor, "#fffefa"),
    text: safeHex(settings.lightTextColor, "#17211d"),
    backgroundMode: safeBackgroundMode(settings.lightBackgroundMode),
    background: safeHex(settings.lightBackgroundColor, "#f5f1e9"),
    background2: safeHex(settings.lightBackgroundColor2, "#e8dfd0"),
    angle: safeAngle(settings.lightBackgroundAngle),
    footer: settings.footerColorLight ? safeHex(settings.footerColorLight, "") : "",
    footerText: settings.footerTextColorLight,
    linkHoverColor: settings.linkHoverColorLight,
    dark: false,
  }
  const dark: ThemeInput = {
    primary: safeHex(settings.darkPrimaryColor, "#7dc4a6"),
    secondary: safeHex(settings.darkSecondaryColor, "#2c3d37"),
    accent: safeHex(settings.darkAccentColor, "#e8906f"),
    primaryForeground: settings.darkPrimaryForegroundColor,
    secondaryForeground: settings.darkSecondaryForegroundColor,
    accentForeground: settings.darkAccentForegroundColor,
    card: safeHex(settings.darkCardColor, "#283731"),
    text: safeHex(settings.darkTextColor, "#f2f3ef"),
    backgroundMode: safeBackgroundMode(settings.darkBackgroundMode),
    background: safeHex(settings.darkBackgroundColor, "#182c27"),
    background2: safeHex(settings.darkBackgroundColor2, "#0f1f1b"),
    angle: safeAngle(settings.darkBackgroundAngle),
    footer: settings.footerColorDark ? safeHex(settings.footerColorDark, "") : "",
    footerText: settings.footerTextColorDark,
    linkHoverColor: settings.linkHoverColorDark,
    dark: true,
  }

  return [
    `:root:not(.dark){${themeDeclarations(light)}}`,
    `:root.dark{${themeDeclarations(dark)}}`,
    gradientRule(":root:not(.dark)", light),
    gradientRule(":root.dark", dark),
  ].join("\n")
}

function adminSurfaceDeclarations(settings: PublicStoreSettings, dark: boolean) {
  const fallbackBackground = dark ? "#182c27" : "#f5f1e9"
  const mode = safeBackgroundMode(dark ? settings.darkBackgroundMode : settings.lightBackgroundMode)
  const background = safeHex(dark ? settings.darkBackgroundColor : settings.lightBackgroundColor, fallbackBackground)
  const background2 = safeHex(dark ? settings.darkBackgroundColor2 : settings.lightBackgroundColor2, fallbackBackground)
  const base = mode === "GRADIENT" ? mix(background, background2, 0.5) : mode === "SOLID" ? background : fallbackBackground
  const card = safeHex(dark ? settings.darkCardColor : settings.lightCardColor, dark ? "#283731" : "#fffefa")
  const text = safeHex(dark ? settings.darkTextColor : settings.lightTextColor, dark ? "#f2f3ef" : "#17211d")
  const primary = safeHex(dark ? settings.darkPrimaryColor : settings.primaryColor, dark ? "#7dc4a6" : "#183b32")
  const secondary = safeHex(dark ? settings.darkSecondaryColor : settings.secondaryColor, dark ? "#2c3d37" : "#f3eee5")
  const accent = safeHex(dark ? settings.darkAccentColor : settings.accentColor, dark ? "#e8906f" : "#d87958")

  return [
    `--primary-foreground:${foregroundColor(dark ? settings.darkPrimaryForegroundColor : settings.lightPrimaryForegroundColor, primary, dark)}`,
    `--secondary:${secondary}`,
    `--secondary-foreground:${foregroundColor(dark ? settings.darkSecondaryForegroundColor : settings.lightSecondaryForegroundColor, secondary, dark)}`,
    `--accent-foreground:${foregroundColor(dark ? settings.darkAccentForegroundColor : settings.lightAccentForegroundColor, accent, dark)}`,
    `--popover:${card}`,
    `--popover-foreground:${text}`,
    `--muted:${mix(base, text, 0.07)}`,
    `--muted-foreground:${mix(base, text, 0.62)}`,
    `--border:${mix(base, text, 0.16)}`,
    `--input:${mix(base, text, 0.2)}`,
    `--chart-1:${primary}`,
    `--chart-2:${accent}`,
    `--chart-3:${secondary}`,
    `--chart-4:${primary}`,
    `--chart-5:${accent}`,
  ].join(";")
}

export function getAdminThemeCss(settings: PublicStoreSettings) {
  return [
    getStoreThemeCss(settings),
    `:root:not(.dark){${adminSurfaceDeclarations(settings, false)}}`,
    `:root.dark{${adminSurfaceDeclarations(settings, true)}}`,
  ].join("\n")
}
