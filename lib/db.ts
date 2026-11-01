import { PrismaClient } from "@prisma/client"

// Dev server can lose DATABASE_URL after the project env file is re-synced; fall back to the local SQLite file.
if (process.env.NODE_ENV !== "production" && !process.env.DATABASE_URL?.trim()) {
  process.env.DATABASE_URL = "file:./dev.db"
}

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined
}

export const prisma = globalForPrisma.prisma ?? new PrismaClient({
  log: process.env.NODE_ENV === "development" ? ["warn", "error"] : ["error"],
})

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma
}

export function isDatabaseConfigured() {
  return Boolean(process.env.DATABASE_URL?.trim())
}

export async function isDatabaseReachable() {
  if (!isDatabaseConfigured()) return false
  try {
    await prisma.$queryRaw`SELECT 1`
    return true
  } catch {
    return false
  }
}
