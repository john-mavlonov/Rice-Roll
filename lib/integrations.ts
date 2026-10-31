import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto"
import { prisma, isDatabaseConfigured } from "@/lib/db"
import { DEFAULT_TELEGRAM_ORDER_TEMPLATE } from "@/lib/telegram-template"

type StoredIntegrationSettings = {
  telegramBotTokenEncrypted: string | null
  telegramChatId: string | null
  telegramOrderTemplate: string | null
  yandexGeocoderKeyEncrypted: string | null
}

export type IntegrationConfig = {
  telegramBotToken: string | null
  telegramChatId: string | null
  telegramOrderTemplate: string
  yandexGeocoderApiKey: string | null
}

function encryptionKey() {
  const secret = process.env.AUTH_SECRET?.trim()
  if (!secret || secret.length < 32) throw new Error("AUTH_SECRET must be set to encrypt integration credentials.")
  return createHash("sha256").update(`nami-integrations:v1:${secret}`).digest()
}

export function encryptIntegrationSecret(value: string) {
  const iv = randomBytes(12)
  const cipher = createCipheriv("aes-256-gcm", encryptionKey(), iv)
  const ciphertext = Buffer.concat([cipher.update(value, "utf8"), cipher.final()])
  return ["v1", iv.toString("base64url"), cipher.getAuthTag().toString("base64url"), ciphertext.toString("base64url")].join(".")
}

export function decryptIntegrationSecret(value: string | null | undefined) {
  if (!value) return null
  try {
    const [version, ivValue, tagValue, ciphertextValue] = value.split(".")
    if (version !== "v1" || !ivValue || !tagValue || !ciphertextValue) return null
    const decipher = createDecipheriv("aes-256-gcm", encryptionKey(), Buffer.from(ivValue, "base64url"))
    decipher.setAuthTag(Buffer.from(tagValue, "base64url"))
    return Buffer.concat([
      decipher.update(Buffer.from(ciphertextValue, "base64url")),
      decipher.final(),
    ]).toString("utf8")
  } catch {
    return null
  }
}

export async function getIntegrationConfig(): Promise<IntegrationConfig> {
  let stored: StoredIntegrationSettings | null = null
  if (isDatabaseConfigured()) {
    try {
      stored = await prisma.integrationSettings.findUnique({
        where: { id: "default" },
        select: {
          telegramBotTokenEncrypted: true,
          telegramChatId: true,
          telegramOrderTemplate: true,
          yandexGeocoderKeyEncrypted: true,
        },
      })
    } catch {
      stored = null
    }
  }

  const telegramToken = decryptIntegrationSecret(stored?.telegramBotTokenEncrypted)
  const yandexKey = decryptIntegrationSecret(stored?.yandexGeocoderKeyEncrypted)
  return {
    telegramBotToken: telegramToken || process.env.TELEGRAM_BOT_TOKEN?.trim() || null,
    telegramChatId: stored?.telegramChatId?.trim() || process.env.TELEGRAM_CHAT_ID?.trim() || null,
    telegramOrderTemplate: stored?.telegramOrderTemplate?.trim() ? stored.telegramOrderTemplate : DEFAULT_TELEGRAM_ORDER_TEMPLATE,
    yandexGeocoderApiKey: yandexKey || process.env.YANDEX_GEOCODER_API_KEY?.trim() || null,
  }
}

export async function getYandexGeocoderApiKey() {
  return (await getIntegrationConfig()).yandexGeocoderApiKey
}
