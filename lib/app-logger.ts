// Запрещает импорт этого файла в клиентском коде (только сервер)
import "server-only"

// Клиент базы и проверка, что база настроена
import { prisma, isDatabaseConfigured } from "@/lib/db"

// Сколько дней хранятся записи журнала
export const APP_LOG_RETENTION_DAYS = 30

// Срок хранения в миллисекундах
const retentionMs = APP_LOG_RETENTION_DAYS * 24 * 60 * 60 * 1000
// Как часто запускать очистку старых записей (раз в час)
const cleanupIntervalMs = 60 * 60 * 1000
// Имена полей, значения которых нельзя записывать в журнал (персональные данные и секреты)
const sensitiveField = /(address|email|phone|comment|password|token|secret|credential|authorization|cookie|payload|request|body|api.?key)/i
// Глобальный объект, где хранится время последней очистки
const globalForAppLogs = globalThis as typeof globalThis & { __namiAppLogCleanupAt?: number }

// Уровни важности события
export type AppLogLevel = "INFO" | "WARN" | "ERROR"

// Данные, которые передаются при записи события
export type AppLogInput = {
  // Уровень важности
  level: AppLogLevel
  // Категория (auth, orders, database…)
  category: string
  // Короткое имя события
  event: string
  // Человекочитаемое сообщение
  message: string
  // Маршрут или модуль, где произошло событие
  route?: string
  // HTTP-статус, если применим
  statusCode?: number | null
  // Длительность операции в миллисекундах
  durationMs?: number | null
  // Дополнительные безопасные данные
  metadata?: Record<string, unknown>
}

// Превращает текст в одну строку и обрезает до нужной длины
function singleLine(value: string, maxLength: number) {
  // Убираем переводы строк и табуляции, схлопываем пробелы, обрезаем
  return value.replace(/[\r\n\t]+/g, " ").replace(/\s+/g, " ").trim().slice(0, maxLength)
}

// Готовит дополнительные данные: отбрасывает чувствительные поля и сложные значения
function safeMetadata(metadata?: Record<string, unknown>) {
  // Если данных нет — сохранять нечего
  if (!metadata) return null
  // Берём пары ключ-значение
  const entries = Object.entries(metadata)
    // Оставляем только безопасные ключи и простые значения
    .filter(([key, value]) => !sensitiveField.test(key) && (value === null || ["string", "number", "boolean"].includes(typeof value)))
    // Не более 20 полей
    .slice(0, 20)
    // Нормализуем ключ и текстовые значения
    .map(([key, value]) => [singleLine(key, 64), typeof value === "string" ? singleLine(value, 160) : value])
  // Если ничего не осталось — null
  if (!entries.length) return null
  // Сохраняем как JSON-строку
  return JSON.stringify(Object.fromEntries(entries))
}

// Удаляет записи журнала старше срока хранения
export async function pruneExpiredAppLogs() {
  // Без базы чистить нечего
  if (!isDatabaseConfigured()) return 0

  // Защищаемся от ошибок удаления
  try {
    // Удаляем записи, созданные раньше границы срока хранения
    const result = await prisma.appLog.deleteMany({
      // Условие: дата создания меньше (старше) границы
      where: { createdAt: { lt: new Date(Date.now() - retentionMs) } },
    })
    // Возвращаем количество удалённых записей
    return result.count
  } catch (error) {
    // Пишем ошибку в консоль сервера
    console.error("[nami-log] Retention cleanup failed.", error instanceof Error ? error.name : "UnknownError")
    // Ничего не удалено
    return 0
  }
}

// Запускает очистку не чаще раза в час при записи нового события
async function pruneOnWrite() {
  // Текущее время
  const now = Date.now()
  // Если час ещё не прошёл с последней очистки — выходим
  if (now - (globalForAppLogs.__namiAppLogCleanupAt ?? 0) < cleanupIntervalMs) return
  // Выполняем очистку
  await pruneExpiredAppLogs()
  // Запоминаем время очистки
  globalForAppLogs.__namiAppLogCleanupAt = now
}

// Главная функция: записать событие в консоль и в базу
export async function logAppEvent(input: AppLogInput) {
  // Формируем запись с ограничением длины полей
  const record = {
    // Уровень важности
    level: input.level,
    // Категория (до 48 символов)
    category: singleLine(input.category, 48),
    // Имя события (до 120 символов)
    event: singleLine(input.event, 120),
    // Сообщение (до 300 символов)
    message: singleLine(input.message, 300),
    // Маршрут (если передан)
    route: input.route ? singleLine(input.route, 160) : null,
    // HTTP-статус только если это целое число
    statusCode: input.statusCode != null && Number.isInteger(input.statusCode) ? input.statusCode : null,
    // Длительность только если это конечное число, округляем и не допускаем минус
    durationMs: input.durationMs != null && Number.isFinite(input.durationMs) ? Math.max(0, Math.round(input.durationMs)) : null,
    // Безопасные дополнительные данные
    details: safeMetadata(input.metadata),
  }
  // JSON для вывода в консоль
  const output = JSON.stringify(record)
  // Выбираем метод консоли по уровню важности
  const writeConsole = input.level === "ERROR" ? console.error : input.level === "WARN" ? console.warn : console.info
  // Пишем в консоль сервера (видно в journalctl)
  writeConsole("[nami-log]", output)

  // Если база не настроена — в базу не пишем
  if (!isDatabaseConfigured()) return

  // Заодно чистим старые записи
  await pruneOnWrite()
  // Пытаемся сохранить запись в базу
  try {
    // Создаём запись журнала
    await prisma.appLog.create({ data: record })
  } catch (error) {
    // Ошибка записи журнала не должна ломать приложение — только сообщаем в консоль
    console.error("[nami-log] Event persistence failed.", JSON.stringify({ event: record.event, errorType: error instanceof Error ? error.name : "UnknownError" }))
  }
}
