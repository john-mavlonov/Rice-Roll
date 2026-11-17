// clsx собирает строку классов из условий, ClassValue — тип допустимых аргументов
import { clsx, type ClassValue } from 'clsx'
// tailwind-merge убирает конфликтующие классы Tailwind (например, p-2 и p-4)
import { twMerge } from 'tailwind-merge'

// Универсальная функция объединения CSS-классов, используется во всех компонентах
export function cn(...inputs: ClassValue[]) {
  // Сначала собираем классы по условиям, затем разрешаем конфликты Tailwind
  return twMerge(clsx(inputs))
}
