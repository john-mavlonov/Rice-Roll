// Счётчик запросов одного клиента: количество и время сброса окна
type Bucket = { count: number; resetAt: number }

const MAX_BUCKETS = 10_000

// Хранилище счётчиков в памяти процесса (ключ — клиент + действие)
const buckets = new Map<string, Bucket>()

function evictOverflow(now: number) {
  if (buckets.size < MAX_BUCKETS) return
  for (const [bucketKey, bucket] of buckets) {
    if (bucket.resetAt <= now) buckets.delete(bucketKey)
  }
  while (buckets.size >= MAX_BUCKETS) {
    const oldestKey = buckets.keys().next().value
    if (oldestKey === undefined) break
    buckets.delete(oldestKey)
  }
}

// Проверяет, не превысил ли клиент лимит запросов за окно времени
export function consumeRateLimit(key: string, limit: number, windowMs: number, now = Date.now()) {
  // Ищем счётчик этого клиента
  const bucket = buckets.get(key)
  // Если счётчика нет или окно закончилось — начинаем новое окно
  if (!bucket || bucket.resetAt <= now) {
    if (!bucket) evictOverflow(now)
    // Создаём счётчик с первым запросом
    buckets.set(key, { count: 1, resetAt: now + windowMs })
    // Разрешаем запрос и сообщаем остаток попыток
    return { allowed: true, remaining: limit - 1, resetAt: now + windowMs }
  }

  // Если лимит исчерпан — отказываем
  if (bucket.count >= limit) {
    // Возвращаем отказ и время, когда можно повторить
    return { allowed: false, remaining: 0, resetAt: bucket.resetAt }
  }

  // Иначе увеличиваем счётчик запросов
  bucket.count += 1
  // Разрешаем запрос и сообщаем остаток
  return { allowed: true, remaining: limit - bucket.count, resetAt: bucket.resetAt }
}

// Определяет IP клиента по заголовкам, которые выставляет доверенный прокси (Nginx/Caddy)
export function getClientAddress(headers: Headers) {
  // Предпочитаем X-Real-IP, который прокси перезаписывает из $remote_addr
  const realIp = headers.get("x-real-ip")?.trim()
  if (realIp) return realIp
  // Иначе берём адрес справа из X-Forwarded-For с учётом числа доверенных прокси (по умолчанию 1)
  const forwardedRaw = headers.get("x-forwarded-for")
  if (forwardedRaw) {
    const parts = forwardedRaw.split(",").map((part) => part.trim()).filter(Boolean)
    if (parts.length) {
      const trustedHops = Math.max(1, Number.parseInt(process.env.TRUSTED_PROXY_COUNT ?? "1", 10) || 1)
      return parts[Math.max(0, parts.length - trustedHops)]
    }
  }
  return "unknown"
}
