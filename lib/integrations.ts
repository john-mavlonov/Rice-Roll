// Криптография Node.js: шифрование AES-256-GCM, хеш и случайные байты
import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto"
// Клиент базы и проверка, что база настроена
import { prisma, isDatabaseConfigured } from "@/lib/db"
// Запись событий в журнал
import { logAppEvent } from "@/lib/app-logger"
// Шаблон Telegram-сообщения по умолчанию
import { DEFAULT_TELEGRAM_ORDER_TEMPLATE } from "@/lib/telegram-template"
import { readWorkerPool, type TelegramWorker, type WorkerStrategy } from "@/lib/telegram-worker-pool"

// Как настройки интеграций хранятся в базе (секреты в зашифрованном виде)
type StoredIntegrationSettings = {
  // Зашифрованный токен Telegram-бота
  telegramBotTokenEncrypted: string | null
  // Идентификатор чата Telegram
  telegramChatId: string | null
  // Способ доставки запросов Telegram
  telegramTransport: string
  // Базовый HTTPS-адрес Cloudflare Worker
  telegramWorkerUrl: string | null
  // Зашифрованный общий секрет Cloudflare Worker
  telegramWorkerSecretEncrypted: string | null
  telegramWorkersJson: string | null
  // Шаблон сообщения о заказе
  telegramOrderTemplate: string | null
  // Включена ли отправка уведомлений о новых заказах
  telegramOrderNotificationsEnabled: boolean
  // Зашифрованный ключ Яндекс Геокодера
  yandexGeocoderKeyEncrypted: string | null
  // Зашифрованный OAuth-токен Yandex Go
  yandexGoOAuthTokenEncrypted: string | null
}

// Готовые к использованию настройки (секреты уже расшифрованы)
export type IntegrationConfig = {
  // Токен бота
  telegramBotToken: string | null
  // Чат для уведомлений
  telegramChatId: string | null
  // Способ отправки уведомлений
  telegramTransport: "DIRECT" | "CLOUDFLARE_WORKER"
  // Адрес и секрет Worker
  telegramWorkerUrl: string | null
  telegramWorkerSecret: string | null
  telegramWorkers: TelegramWorker[]
  telegramWorkerStrategy: WorkerStrategy
  // Шаблон сообщения
  telegramOrderTemplate: string
  // Отправлять ли уведомления о новых заказах
  telegramOrderNotificationsEnabled: boolean
  // Ключ Яндекса
  yandexGeocoderApiKey: string | null
  // OAuth-токен Yandex Go
  yandexGoOAuthToken: string | null
}

// Получает 32-байтный ключ шифрования из AUTH_SECRET
function encryptionKey() {
  // Читаем секрет из окружения
  const secret = process.env.AUTH_SECRET?.trim()
  // Без достаточно длинного секрета шифровать нельзя
  if (!secret || secret.length < 32) throw new Error("AUTH_SECRET must be set to encrypt integration credentials.")
  // Хешируем секрет SHA-256 с префиксом и получаем ключ нужной длины
  return createHash("sha256").update(`nami-integrations:v1:${secret}`).digest()
}

// Шифрует секрет перед сохранением в базу
export function encryptIntegrationSecret(value: string) {
  // Случайный вектор инициализации (уникален для каждого шифрования)
  const iv = randomBytes(12)
  // Создаём шифр AES-256-GCM
  const cipher = createCipheriv("aes-256-gcm", encryptionKey(), iv)
  // Шифруем текст
  const ciphertext = Buffer.concat([cipher.update(value, "utf8"), cipher.final()])
  // Склеиваем версию, вектор, тег проверки и шифртекст в одну строку
  return ["v1", iv.toString("base64url"), cipher.getAuthTag().toString("base64url"), ciphertext.toString("base64url")].join(".")
}

// Расшифровывает секрет, прочитанный из базы
export function decryptIntegrationSecret(value: string | null | undefined) {
  // Если значения нет — возвращаем null
  if (!value) return null
  // Расшифровка может упасть при неверном ключе
  try {
    // Делим строку на части
    const [version, ivValue, tagValue, ciphertextValue] = value.split(".")
    // Проверяем версию формата и наличие всех частей
    if (version !== "v1" || !ivValue || !tagValue || !ciphertextValue) return null
    // Создаём дешифратор с тем же ключом и вектором
    const decipher = createDecipheriv("aes-256-gcm", encryptionKey(), Buffer.from(ivValue, "base64url"))
    // Передаём тег проверки целостности
    decipher.setAuthTag(Buffer.from(tagValue, "base64url"))
    // Расшифровываем и возвращаем текст
    return Buffer.concat([
      // Основная часть данных
      decipher.update(Buffer.from(ciphertextValue, "base64url")),
      // Завершение расшифровки с проверкой тега
      decipher.final(),
    ]).toString("utf8")
  } catch (error) {
    // Пишем в журнал, что расшифровать не удалось (сам секрет в журнал не попадает)
    void logAppEvent({ level: "ERROR", category: "auth", event: "integration.secret_decryption_failed", message: "A saved integration secret could not be decrypted. Secret values are excluded from logs.", route: "integrations.secrets", metadata: { errorType: error instanceof Error ? error.name : "UnknownError" } })
    // Возвращаем null вместо ошибки
    return null
  }
}

// Собирает настройки интеграций: сначала из базы, затем из переменных окружения
export async function getIntegrationConfig(): Promise<IntegrationConfig> {
  // Сюда загрузим сохранённые настройки
  let stored: StoredIntegrationSettings | null = null
  // Читаем базу, только если она настроена
  if (isDatabaseConfigured()) {
    // Защищаемся от ошибок чтения
    try {
      // Ищем единственную запись настроек
      stored = await prisma.integrationSettings.findUnique({
        // Идентификатор записи
        where: { id: "default" },
        // Выбираем только нужные поля
        select: {
          // Зашифрованный токен бота
          telegramBotTokenEncrypted: true,
          // Чат Telegram
          telegramChatId: true,
          telegramTransport: true,
          telegramWorkerUrl: true,
          telegramWorkerSecretEncrypted: true,
          telegramWorkersJson: true,
          // Шаблон сообщения
          telegramOrderTemplate: true,
          telegramOrderNotificationsEnabled: true,
          // Зашифрованный ключ Яндекса
          yandexGeocoderKeyEncrypted: true,
          yandexGoOAuthTokenEncrypted: true,
        },
      })
    } catch (error) {
      // При ошибке считаем, что в базе ничего нет
      stored = null
      // И записываем ошибку в журнал
      await logAppEvent({ level: "ERROR", category: "database", event: "integration.settings_load_failed", message: "Encrypted integration settings could not be read from the database.", route: "integrations.settings", metadata: { errorType: error instanceof Error ? error.name : "UnknownError" } })
    }
  }

  // Расшифровываем секреты Telegram
  const telegramToken = decryptIntegrationSecret(stored?.telegramBotTokenEncrypted)
  const telegramWorkerSecret = decryptIntegrationSecret(stored?.telegramWorkerSecretEncrypted)
  const pool = readWorkerPool(stored?.telegramWorkersJson, stored?.telegramWorkerUrl, stored?.telegramWorkerSecretEncrypted)
  const telegramWorkers = pool.workers.map(({ secretEncrypted, ...worker }) => ({ ...worker, secret: decryptIntegrationSecret(secretEncrypted) }))
  const telegramTransport = stored?.telegramTransport === "CLOUDFLARE_WORKER" ? "CLOUDFLARE_WORKER" : "DIRECT"
  const hasStoredTelegramToken = stored?.telegramBotTokenEncrypted !== null && stored?.telegramBotTokenEncrypted !== undefined
  const hasStoredTelegramChatId = stored?.telegramChatId !== null && stored?.telegramChatId !== undefined
  // Расшифровываем ключ Яндекса
  const yandexKey = decryptIntegrationSecret(stored?.yandexGeocoderKeyEncrypted)
  const yandexGoToken = decryptIntegrationSecret(stored?.yandexGoOAuthTokenEncrypted)
  // Возвращаем итоговые настройки
  return {
    // Сохранённое значение базы имеет приоритет, даже если оно намеренно пустое
    telegramBotToken: hasStoredTelegramToken ? telegramToken || null : process.env.TELEGRAM_BOT_TOKEN?.trim() || null,
    telegramChatId: hasStoredTelegramChatId ? stored?.telegramChatId?.trim() || null : process.env.TELEGRAM_CHAT_ID?.trim() || null,
    telegramTransport,
    telegramWorkerUrl: stored?.telegramWorkerUrl?.trim() || null,
    telegramWorkerSecret,
    telegramWorkers,
    telegramWorkerStrategy: pool.strategy,
    // Свой шаблон или шаблон по умолчанию
    telegramOrderTemplate: stored?.telegramOrderTemplate?.trim() ? stored.telegramOrderTemplate : DEFAULT_TELEGRAM_ORDER_TEMPLATE,
    telegramOrderNotificationsEnabled: stored?.telegramOrderNotificationsEnabled ?? true,
    // Ключ Яндекса из базы, иначе из окружения
    yandexGeocoderApiKey: yandexKey || process.env.YANDEX_GEOCODER_API_KEY?.trim() || null,
    yandexGoOAuthToken: yandexGoToken || process.env.YANDEX_GO_OAUTH_TOKEN?.trim() || null,
  }
}

// Короткая функция: вернуть только ключ Яндекс Геокодера
export async function getYandexGeocoderApiKey() {
  // Берём общие настройки и достаём ключ
  return (await getIntegrationConfig()).yandexGeocoderApiKey
}

export async function getYandexGoOAuthToken() {
  return (await getIntegrationConfig()).yandexGoOAuthToken
}
