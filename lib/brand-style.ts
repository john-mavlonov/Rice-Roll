// Тип для inline-стилей React
import type { CSSProperties } from "react"
// Тип публичных настроек магазина
import type { PublicStoreSettings } from "@/lib/storefront"

// Выбирает чёрный или белый цвет текста, чтобы он читался на заданном фоне
function readableForeground(hex: string) {
  // Убираем пробелы и символ # из цвета
  const value = hex.trim().replace(/^#/, "")
  // Короткую запись #abc превращаем в #aabbcc
  const normalized = value.length === 3 ? [...value].map((channel) => `${channel}${channel}`).join("") : value
  // Если цвет некорректный — используем белый текст
  if (!/^[\da-f]{6}$/i.test(normalized)) return "#ffffff"

  // Разбиваем цвет на каналы R, G, B и приводим к диапазону 0–1
  const channels = normalized.match(/.{2}/g)?.map((channel) => Number.parseInt(channel, 16) / 255)
  // Если каналов не три — снова белый текст
  if (!channels || channels.length !== 3) return "#ffffff"

  // Переводим каналы из sRGB в линейное пространство для расчёта яркости
  const [red = 0, green = 0, blue = 0] = channels.map((channel) =>
    // Формула гамма-коррекции sRGB
    channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4,
  )
  // Относительная яркость цвета по стандарту WCAG
  const luminance = 0.2126 * red + 0.7152 * green + 0.0722 * blue
  // Контраст чёрного текста на этом фоне
  const blackContrast = (luminance + 0.05) / 0.05
  // Контраст белого текста на этом фоне
  const whiteContrast = 1.05 / (luminance + 0.05)

  // Выбираем тот цвет текста, у которого контраст выше
  return blackContrast >= whiteContrast ? "#000000" : "#ffffff"
}

// Превращает фирменные цвета из админки в CSS-переменные для всей витрины
export function getBrandStyle(settings: PublicStoreSettings): CSSProperties {
  // Возвращаем объект CSS-переменных
  return {
    // Основной цвет бренда
    "--store-primary": settings.primaryColor,
    // Вторичный цвет бренда
    "--store-secondary": settings.secondaryColor,
    // Акцентный цвет бренда
    "--store-accent": settings.accentColor,
    // Основной цвет компонентов интерфейса
    "--primary": settings.primaryColor,
    // Цвет текста на основном цвете (подбирается автоматически)
    "--primary-foreground": readableForeground(settings.primaryColor),
    // Вторичный цвет компонентов
    "--secondary": settings.secondaryColor,
    // Цвет текста на вторичном цвете
    "--secondary-foreground": readableForeground(settings.secondaryColor),
    // Акцентный цвет компонентов
    "--accent": settings.accentColor,
    // Цвет текста на акцентном цвете
    "--accent-foreground": readableForeground(settings.accentColor),
    // Цвет рамки фокуса совпадает с основным цветом
    "--ring": settings.primaryColor,
  } as CSSProperties
}
