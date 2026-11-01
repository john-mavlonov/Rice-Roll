import "server-only"

import { prisma, isDatabaseConfigured } from "@/lib/db"

export const APP_LOG_RETENTION_DAYS = 30

const retentionMs = APP_LOG_RETENTION_DAYS * 24 * 60 * 60 * 1000
const cleanupIntervalMs = 60 * 60 * 1000
const sensitiveField = /(address|email|phone|comment|password|token|secret|credential|authorization|cookie|payload|request|body|api.?key)/i
const globalForAppLogs = globalThis as typeof globalThis & { __namiAppLogCleanupAt?: number }

export type AppLogLevel = "INFO" | "WARN" | "ERROR"

export type AppLogInput = {
  level: AppLogLevel
  category: string
  event: string
  message: string
  route?: string
  statusCode?: number | null
  durationMs?: number | null
  metadata?: Record<string, unknown>
}

function singleLine(value: string, maxLength: number) {
  return value.replace(/[\r\n\t]+/g, " ").replace(/\s+/g, " ").trim().slice(0, maxLength)
}

function safeMetadata(metadata?: Record<string, unknown>) {
  if (!metadata) return null
  const entries = Object.entries(metadata)
    .filter(([key, value]) => !sensitiveField.test(key) && (value === null || ["string", "number", "boolean"].includes(typeof value)))
    .slice(0, 20)
    .map(([key, value]) => [singleLine(key, 64), typeof value === "string" ? singleLine(value, 160) : value])
  if (!entries.length) return null
  return JSON.stringify(Object.fromEntries(entries))
}

export async function pruneExpiredAppLogs() {
  if (!isDatabaseConfigured()) return 0

  try {
    const result = await prisma.appLog.deleteMany({
      where: { createdAt: { lt: new Date(Date.now() - retentionMs) } },
    })
    return result.count
  } catch (error) {
    console.error("[nami-log] Retention cleanup failed.", error instanceof Error ? error.name : "UnknownError")
    return 0
  }
}

async function pruneOnWrite() {
  const now = Date.now()
  if (now - (globalForAppLogs.__namiAppLogCleanupAt ?? 0) < cleanupIntervalMs) return
  await pruneExpiredAppLogs()
  globalForAppLogs.__namiAppLogCleanupAt = now
}

export async function logAppEvent(input: AppLogInput) {
  const record = {
    level: input.level,
    category: singleLine(input.category, 48),
    event: singleLine(input.event, 120),
    message: singleLine(input.message, 300),
    route: input.route ? singleLine(input.route, 160) : null,
    statusCode: input.statusCode != null && Number.isInteger(input.statusCode) ? input.statusCode : null,
    durationMs: input.durationMs != null && Number.isFinite(input.durationMs) ? Math.max(0, Math.round(input.durationMs)) : null,
    details: safeMetadata(input.metadata),
  }
  const output = JSON.stringify(record)
  const writeConsole = input.level === "ERROR" ? console.error : input.level === "WARN" ? console.warn : console.info
  writeConsole("[nami-log]", output)

  if (!isDatabaseConfigured()) return

  await pruneOnWrite()
  try {
    await prisma.appLog.create({ data: record })
  } catch (error) {
    console.error("[nami-log] Event persistence failed.", JSON.stringify({ event: record.event, errorType: error instanceof Error ? error.name : "UnknownError" }))
  }
}
