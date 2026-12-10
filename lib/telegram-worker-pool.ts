import { randomUUID } from "node:crypto"
import { lookup } from "node:dns/promises"
import { BlockList, isIP } from "node:net"
import { request } from "node:https"

export const WORKER_PROVIDERS = ["Cloudflare", "Fastly", "Netlify", "Supabase", "EdgeOne", "Vercel", "Custom"] as const
export type WorkerProvider = typeof WORKER_PROVIDERS[number]
export type WorkerStrategy = "PROVIDER" | "PRIORITY"
export type StoredWorker = { id: string; name: string; provider: WorkerProvider; url: string; enabled: boolean; secretEncrypted: string }
export type TelegramWorker = Omit<StoredWorker, "secretEncrypted"> & { secret: string | null }
export type StoredPool = { strategy: WorkerStrategy; workers: StoredWorker[] }

const domains = ["workers.dev", "edgecompute.app", "netlify.app", "supabase.co", "edgeone.app", "edgeone.dev", "vercel.app"]
export function normalizeWorkerUrl(value: string) {
  const url = new URL(value.trim())
  const host = url.hostname.toLowerCase()
  const custom = (process.env.TELEGRAM_WORKER_ALLOWED_HOSTS || "").split(",").map(x => x.trim().toLowerCase()).filter(Boolean)
  if (url.protocol !== "https:" || url.port || url.username || url.password || url.search || url.hash ||
      isIP(host) || host.length > 253 || !(domains.some(domain => host.endsWith("." + domain)) || custom.includes(host))) {
    throw new Error("Недопустимый HTTPS-адрес Worker")
  }
  if (url.pathname === "/") url.pathname = "/telegram"
  if (url.href.length > 512) throw new Error("Слишком длинный URL Worker")
  return url.href
}

export function readWorkerPool(raw: string | null | undefined, legacyUrl?: string | null, legacySecret?: string | null): StoredPool {
  if (raw != null) {
    try {
      const parsed = JSON.parse(raw) as StoredPool
      if (["PROVIDER", "PRIORITY"].includes(parsed.strategy) && Array.isArray(parsed.workers)) return parsed
    } catch { /* malformed settings must not silently activate legacy routes */ }
    return { strategy: "PROVIDER", workers: [] }
  }
  if (legacyUrl && legacySecret) {
    try {
      return {
        strategy: "PROVIDER",
        workers: [{
          id: "legacy-cloudflare", name: "Cloudflare #1", provider: "Cloudflare",
          url: new URL("/telegram", legacyUrl).href, enabled: true, secretEncrypted: legacySecret,
        }],
      }
    } catch {
      return { strategy: "PROVIDER", workers: [] }
    }
  }
  return { strategy: "PROVIDER", workers: [] }
}

export function saveWorkerPool(raw: string, previous: StoredPool, encrypt: (value: string) => string): StoredPool {
  const input = JSON.parse(raw) as { strategy: unknown; workers: unknown }
  if (input.strategy !== "PROVIDER" && input.strategy !== "PRIORITY") throw new Error("Стратегия Worker")
  if (!Array.isArray(input.workers)) throw new Error("Список Worker")
  const ids = new Set<string>(), urls = new Set<string>()
  const workers = input.workers.map(row => {
    if (!row || typeof row !== "object" || typeof row.name !== "string" || typeof row.url !== "string" ||
        typeof row.secret !== "string" || typeof row.enabled !== "boolean" ||
        !WORKER_PROVIDERS.includes(row.provider)) throw new Error("Некорректный Worker")
    const name = row.name.trim(), url = normalizeWorkerUrl(row.url)
    if (!name || name.length > 100 || urls.has(url)) throw new Error("Название или дубликат URL Worker")
    urls.add(url)
    const old = previous.workers.find(w => w.id === row.id)
    const id = old?.id ?? randomUUID()
    if (ids.has(id)) throw new Error("Дубликат Worker")
    ids.add(id)
    const secret = row.secret.trim()
    // Never carry a credential over to a different endpoint without explicit entry.
    if (secret && (secret.length < 32 || secret.length > 256)) throw new Error("Длина ключа Worker")
    const secretEncrypted = secret ? encrypt(secret) : old?.url === url ? old.secretEncrypted : null
    if (!secretEncrypted) throw new Error("Введите секрет Worker")
    return { id, name, provider: row.provider as WorkerProvider, url, enabled: row.enabled, secretEncrypted }
  })
  return { strategy: input.strategy, workers }
}

export function orderedWorkers<T extends { provider: string; enabled: boolean }>(workers: T[], strategy: WorkerStrategy): T[] {
  const active = workers.filter(w => w.enabled)
  if (strategy === "PRIORITY") return active
  const groups = new Map<string, T[]>()
  for (const worker of active) {
    const group = groups.get(worker.provider) || []
    group.push(worker); groups.set(worker.provider, group)
  }
  const result: T[] = []
  for (let i = 0; result.length < active.length; i++) {
    for (const group of groups.values()) if (group[i]) result.push(group[i])
  }
  return result
}

const blocked = new BlockList()
for (const [ip, prefix] of [["0.0.0.0",8],["10.0.0.0",8],["100.64.0.0",10],["127.0.0.0",8],["169.254.0.0",16],["172.16.0.0",12],["192.0.0.0",24],["192.0.2.0",24],["192.88.99.0",24],["192.168.0.0",16],["198.18.0.0",15],["198.51.100.0",24],["203.0.113.0",24],["224.0.0.0",3]] as [string,number][]) blocked.addSubnet(ip, prefix, "ipv4")
export class WorkerNetworkError extends Error {
  constructor(readonly safeToRetry: boolean) { super("Worker network error") }
}
export type WorkerResponse = { status: number; upstream: boolean; data: unknown }
export async function callWorker(worker: TelegramWorker, payload: unknown, timeout: number): Promise<WorkerResponse> {
  const url = new URL(normalizeWorkerUrl(worker.url))
  const deadline = Date.now() + timeout
  let timer: ReturnType<typeof setTimeout> | undefined
  let addresses: Awaited<ReturnType<typeof lookup>> | {address: string; family: number}[]
  try {
    addresses = await Promise.race([
      lookup(url.hostname, { family: 4, all: true }),
      new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new Error("DNS timeout")), timeout) }),
    ])
  } catch { throw new WorkerNetworkError(true) }
  finally { if (timer) clearTimeout(timer) }
  if (!Array.isArray(addresses) || !addresses.length || addresses.some(a => blocked.check(a.address, "ipv4"))) throw new WorkerNetworkError(true)
  const remaining = deadline - Date.now()
  if (remaining <= 0) throw new WorkerNetworkError(true)
  const body = JSON.stringify(payload)
  return new Promise((resolve, reject) => {
    // Pin the vetted DNS address; use original hostname for TLS and Host.
    // No HTTP redirects, proxies, or arbitrary local-network targets.
    const req = request({
      hostname: addresses[0].address, servername: url.hostname, port: 443, path: url.pathname,
      method: "POST", agent: false, signal: AbortSignal.timeout(remaining),
      headers: { host: url.hostname, "content-type": "application/json", "content-length": Buffer.byteLength(body), authorization: "Bearer " + worker.secret },
    }, res => {
      const chunks: Buffer[] = []; let size = 0
      res.on("data", chunk => {
        size += chunk.length
        if (size > 65536) { res.destroy(); reject(new WorkerNetworkError(false)) }
        else chunks.push(Buffer.from(chunk))
      })
      res.on("error", () => reject(new WorkerNetworkError(false)))
      res.on("aborted", () => reject(new WorkerNetworkError(false)))
      res.on("end", () => {
        let data: unknown = null
        try { data = JSON.parse(Buffer.concat(chunks).toString("utf8")) } catch { /* provider HTML */ }
        resolve({ status: res.statusCode || 502, upstream: res.headers["x-telegram-relay"] === "upstream", data })
      })
    })
    req.on("error", (error: NodeJS.ErrnoException) => reject(new WorkerNetworkError(["ENOTFOUND","EAI_AGAIN","ECONNREFUSED","ENETUNREACH","EHOSTUNREACH"].includes(error.code || ""))))
    req.end(body)
  })
}

export function workerRejected(data: unknown) {
  if (!data || typeof data !== "object") return false
  const value = data as { relay_status?: string; description?: string; error_code?: number }
  return value.relay_status === "rejected" || (value.error_code === 401 && value.description === "Worker secret is invalid.")
}

export function isTelegramError(data: unknown, upstream: boolean) {
  if (!data || typeof data !== "object") return false
  const value = data as { ok?: boolean; error_code?: number; description?: string }
  return value.ok === false && typeof value.error_code === "number" &&
    (upstream || /^(Unauthorized|Forbidden|Bad Request|Too Many Requests|Not Found)(:|$)/i.test(value.description || ""))
}
