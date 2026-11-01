// Любое значение, которое можно привести к строке-числу (число, строка, Decimal)
type MoneyLike = string | number | { toString(): string }

// Форматирует цену как "1 250 ₽"
export function formatPrice(value: MoneyLike) {
  // Приводим значение к числу
  const amount = Number(value)
  // Создаём форматтер российских рублей
  return new Intl.NumberFormat("ru-RU", {
    // Формат валюты
    style: "currency",
    // Валюта — рубль
    currency: "RUB",
    // Целые суммы без копеек, дробные — с двумя знаками
    maximumFractionDigits: Number.isInteger(amount) ? 0 : 2,
    // Форматируем число (некорректное значение считаем нулём)
  }).format(Number.isFinite(amount) ? amount : 0)
}

// Переводит рубли ("12,50") в целые копейки (1250), чтобы не терять точность
export function toCents(value: MoneyLike) {
  // Убираем пробелы и заменяем запятую на точку
  const normalized = String(value).trim().replace(",", ".")
  // Делим на рубли и копейки
  const [whole = "0", fraction = ""] = normalized.split(".")
  // Берём ровно два знака копеек
  const cents = Number((fraction + "00").slice(0, 2))
  // Целая часть — рубли
  const rubles = Number(whole)
  // Проверяем, что числа корректные и безопасные
  if (!Number.isSafeInteger(rubles) || !Number.isSafeInteger(cents)) {
    // Некорректную сумму не принимаем
    throw new Error("Invalid money amount")
  }
  // Итог в копейках
  return rubles * 100 + cents
}

// Переводит копейки обратно в строку "12.50"
export function fromCents(value: number) {
  // Рубли — целая часть, копейки — остаток с ведущим нулём
  return `${Math.floor(value / 100)}.${String(value % 100).padStart(2, "0")}`
}

// Форматирует дату без времени с учётом часового пояса магазина
export function formatDate(value: Date | string, timeZone = "Europe/Moscow") {
  // Среднюю форму даты выводим по-русски
  return new Intl.DateTimeFormat("ru-RU", { dateStyle: "medium", timeZone }).format(new Date(value))
}

// Форматирует дату вместе с временем
export function formatDateTime(value: Date | string, timeZone = "Europe/Moscow") {
  // Создаём русский форматтер даты и времени
  return new Intl.DateTimeFormat("ru-RU", {
    // Средний формат даты
    dateStyle: "medium",
    // Короткий формат времени
    timeStyle: "short",
    // Часовой пояс магазина
    timeZone,
    // Применяем к значению
  }).format(new Date(value))
}

// Экранирует HTML-символы, чтобы текст клиента не ломал разметку Telegram
export function escapeHtml(value: string) {
  // Заменяем каждый опасный символ
  return value.replace(/[&<>"']/g, (character) => {
    // Таблица замен
    const entities: Record<string, string> = {
      // Амперсанд
      "&": "&amp;",
      // Знак "меньше"
      "<": "&lt;",
      // Знак "больше"
      ">": "&gt;",
      // Двойная кавычка
      '"': "&quot;",
      // Одинарная кавычка
      "'": "&#39;",
    }
    // Возвращаем безопасную замену
    return entities[character]
  })
}
