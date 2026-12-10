// Клиент Prisma — единая точка доступа к базе SQLite
import { PrismaClient } from "@prisma/client"

// Dev server can lose DATABASE_URL after the project env file is re-synced; fall back to the local SQLite file.
// В режиме разработки, если адрес базы не задан, используем локальный файл dev.db
if (process.env.NODE_ENV !== "production" && !process.env.DATABASE_URL?.trim()) {
  // Подставляем путь к локальной базе
  process.env.DATABASE_URL = "file:./dev.db"
}

// Глобальный объект, где в разработке хранится единственный клиент Prisma
const globalForPrisma = globalThis as unknown as {
  // Сохранённый клиент (или undefined, если ещё не создан)
  prisma: PrismaClient | undefined
  sqliteConfigured?: boolean
}

// Используем уже созданный клиент или создаём новый (защита от дублей при hot reload)
export const prisma = globalForPrisma.prisma ?? new PrismaClient({
  // В разработке логируем предупреждения и ошибки, в production — только ошибки
  log: process.env.NODE_ENV === "development" ? ["warn", "error"] : ["error"],
})

// Вне production сохраняем клиент глобально, чтобы не открывать лишние соединения
if (process.env.NODE_ENV !== "production") {
  // Запоминаем клиент
  globalForPrisma.prisma = prisma
}

// Настраиваем SQLite для конкурентного доступа: WAL, таймаут ожидания блокировки и внешние ключи
async function configureSqlitePragmas() {
  if (globalForPrisma.sqliteConfigured || !process.env.DATABASE_URL?.trim()) return
  globalForPrisma.sqliteConfigured = true
  try {
    await prisma.$queryRawUnsafe("PRAGMA journal_mode = WAL;")
    await prisma.$executeRawUnsafe("PRAGMA synchronous = NORMAL;")
    await prisma.$executeRawUnsafe("PRAGMA busy_timeout = 5000;")
    await prisma.$executeRawUnsafe("PRAGMA foreign_keys = ON;")
  } catch {
    // На этапе сборки или до инициализации файла БД прагмы применятся при следующем запуске
    globalForPrisma.sqliteConfigured = false
  }
}

void configureSqlitePragmas()

// Проверяет, что адрес базы данных задан
export function isDatabaseConfigured() {
  // Непустая строка DATABASE_URL означает, что база настроена
  return Boolean(process.env.DATABASE_URL?.trim())
}

// Проверяет, что к базе действительно можно подключиться
export async function isDatabaseReachable() {
  // Если адрес не задан — база недоступна
  if (!isDatabaseConfigured()) return false
  // Пробуем выполнить простейший запрос
  try {
    // SELECT 1 — самый лёгкий запрос для проверки связи
    await prisma.$queryRaw`SELECT 1`
    // Запрос прошёл — база доступна
    return true
  } catch {
    // Любая ошибка — база недоступна
    return false
  }
}
