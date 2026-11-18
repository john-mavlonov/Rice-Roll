// Счётчик запросов одного клиента: количество и время сброса окна
type Bucket = { count: number; resetAt: number }

// Хранилище счётчиков в памяти процесса (ключ — клиент + действие)
const buckets = new Map<string, Bucket>()

// Проверяет, не превысил ли клиент лимит запросов за окно времени
export function consumeRateLimit(key: string, limit: number, windowMs: number, now = Date.now()) {
  // Если счётчиков накопилось много — чистим устаревшие, чтобы не росла память
  if (buckets.size > 5000) {
    // Перебираем все счётчики
    for (const [bucketKey, bucket] of buckets) {
      // Удаляем те, у которых окно уже закончилось
      if (bucket.resetAt <= now) buckets.delete(bucketKey)
    }
  }

  // Ищем счётчик этого клиента
  const bucket = buckets.get(key)
  // Если счётчика нет или окно закончилось — начинаем новое окно
  if (!bucket || bucket.resetAt <= now) {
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

// Определяет IP клиента по заголовкам, которые добавляет Nginx
export function getClientAddress(headers: Headers) {
  // Берём первый адрес из цепочки X-Forwarded-For (это реальный клиент)
  const forwarded = headers.get("x-forwarded-for")?.split(",")[0]?.trim()
  // Если его нет — пробуем X-Real-IP, иначе "unknown"
  return forwarded || headers.get("x-real-ip") || "unknown"
}
