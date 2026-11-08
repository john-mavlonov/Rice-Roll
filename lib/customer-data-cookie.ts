import "server-only"

import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto"
import { cookies } from "next/headers"
import { z } from "zod"
import { isDatabaseConfigured, prisma } from "@/lib/db"

export const CUSTOMER_DATA_COOKIE_NAME = "nami_customer_profile_v1"

export const customerDataProfileSchema = z.object({
  customerName: z.string().trim().max(100).optional(),
  phone: z.string().trim().max(32).optional(),
  address: z.string().trim().max(400).optional(),
  comment: z.string().trim().max(600).optional(),
  fulfillment: z.enum(["DELIVERY", "PICKUP"]).optional(),
}).strict()

export type CustomerDataProfile = z.infer<typeof customerDataProfileSchema>

export type CustomerDataCookiePluginSettings = {
  enabled: boolean
  saveName: boolean
  savePhone: boolean
  saveAddress: boolean
  saveComment: boolean
  saveFulfillment: boolean
  cookieMaxAgeDays: number | null
}

export const DEFAULT_CUSTOMER_DATA_COOKIE_PLUGIN_SETTINGS: CustomerDataCookiePluginSettings = {
  enabled: false,
  saveName: true,
  savePhone: true,
  saveAddress: true,
  saveComment: false,
  saveFulfillment: true,
  cookieMaxAgeDays: 30,
}

async function loadCustomerDataCookiePluginSettings() {
  if (!isDatabaseConfigured()) return { settings: DEFAULT_CUSTOMER_DATA_COOKIE_PLUGIN_SETTINGS, available: false }

  try {
    const settings = await prisma.customerDataCookiePlugin.findUnique({ where: { id: "default" } })
    if (!settings) return { settings: DEFAULT_CUSTOMER_DATA_COOKIE_PLUGIN_SETTINGS, available: true }

    return {
      available: true,
      settings: {
        enabled: settings.enabled,
        saveName: settings.saveName,
        savePhone: settings.savePhone,
        saveAddress: settings.saveAddress,
        saveComment: settings.saveComment,
        saveFulfillment: settings.saveFulfillment,
        cookieMaxAgeDays: settings.cookieMaxAgeDays,
      },
    }
  } catch {
    return { settings: DEFAULT_CUSTOMER_DATA_COOKIE_PLUGIN_SETTINGS, available: false }
  }
}

export async function getCustomerDataCookiePluginSettings(): Promise<CustomerDataCookiePluginSettings> {
  return (await loadCustomerDataCookiePluginSettings()).settings
}

function encryptionKey() {
  const secret = process.env.AUTH_SECRET?.trim()
  if (!secret || secret.length < 32) throw new Error("Customer data cookie encryption is unavailable.")
  return createHash("sha256").update(`nami-customer-data-cookie:v1:${secret}`).digest()
}

function encryptProfile(profile: CustomerDataProfile) {
  const iv = randomBytes(12)
  const cipher = createCipheriv("aes-256-gcm", encryptionKey(), iv)
  cipher.setAAD(Buffer.from("nami-customer-profile:v1"))
  const encrypted = Buffer.concat([cipher.update(JSON.stringify(profile), "utf8"), cipher.final()])
  return ["v1", iv.toString("base64url"), cipher.getAuthTag().toString("base64url"), encrypted.toString("base64url")].join(".")
}

function decryptProfile(value: string | undefined): CustomerDataProfile | null {
  if (!value) return null

  try {
    const [version, ivValue, tagValue, encryptedValue] = value.split(".")
    if (version !== "v1" || !ivValue || !tagValue || !encryptedValue) return null

    const decipher = createDecipheriv("aes-256-gcm", encryptionKey(), Buffer.from(ivValue, "base64url"))
    decipher.setAAD(Buffer.from("nami-customer-profile:v1"))
    decipher.setAuthTag(Buffer.from(tagValue, "base64url"))
    const plaintext = Buffer.concat([
      decipher.update(Buffer.from(encryptedValue, "base64url")),
      decipher.final(),
    ]).toString("utf8")
    const parsed = customerDataProfileSchema.safeParse(JSON.parse(plaintext))
    return parsed.success ? parsed.data : null
  } catch {
    return null
  }
}

const cookieFieldByteLimits = { customerName: 320, phone: 128, address: 900, comment: 900 } as const

function truncateUtf8(value: string, maxBytes: number) {
  let result = ""
  let byteLength = 0
  for (const character of value) {
    const characterBytes = Buffer.byteLength(character, "utf8")
    if (byteLength + characterBytes > maxBytes) break
    result += character
    byteLength += characterBytes
  }
  return result
}

function fitProfileToCookie(profile: CustomerDataProfile): CustomerDataProfile {
  const fitted: CustomerDataProfile = {}
  if (profile.customerName) fitted.customerName = truncateUtf8(profile.customerName, cookieFieldByteLimits.customerName)
  if (profile.phone) fitted.phone = truncateUtf8(profile.phone, cookieFieldByteLimits.phone)
  if (profile.address) fitted.address = truncateUtf8(profile.address, cookieFieldByteLimits.address)
  if (profile.comment) fitted.comment = truncateUtf8(profile.comment, cookieFieldByteLimits.comment)
  if (profile.fulfillment) fitted.fulfillment = profile.fulfillment
  return fitted
}

function selectedProfile(profile: CustomerDataProfile, settings: CustomerDataCookiePluginSettings): CustomerDataProfile {
  const selected: CustomerDataProfile = {}
  if (settings.saveName && profile.customerName) selected.customerName = profile.customerName
  if (settings.savePhone && profile.phone) selected.phone = profile.phone
  if (settings.saveAddress && profile.address) selected.address = profile.address
  if (settings.saveComment && profile.comment) selected.comment = profile.comment
  if (settings.saveFulfillment && profile.fulfillment) selected.fulfillment = profile.fulfillment
  return fitProfileToCookie(selected)
}

export async function getCustomerDataCookieState() {
  const { settings, available } = await loadCustomerDataCookiePluginSettings()
  if (!available || !settings.enabled) return { enabled: false, profile: null as CustomerDataProfile | null }

  try {
    const cookieStore = await cookies()
    const profile = decryptProfile(cookieStore.get(CUSTOMER_DATA_COOKIE_NAME)?.value)
    return { enabled: true, profile: profile ? selectedProfile(profile, settings) : null }
  } catch {
    return { enabled: true, profile: null as CustomerDataProfile | null }
  }
}

export async function persistCustomerDataProfile(input: unknown) {
  try {
    const { settings, available } = await loadCustomerDataCookiePluginSettings()
    if (!available) return false

    const cookieStore = await cookies()
    if (!settings.enabled) {
      cookieStore.delete(CUSTOMER_DATA_COOKIE_NAME)
      return false
    }

    const parsed = customerDataProfileSchema.safeParse(input)
    if (!parsed.success) return false

    const current = selectedProfile(decryptProfile(cookieStore.get(CUSTOMER_DATA_COOKIE_NAME)?.value) ?? {}, settings)
    const next = { ...current }
    const fields = [
      ["customerName", settings.saveName],
      ["phone", settings.savePhone],
      ["address", settings.saveAddress],
      ["comment", settings.saveComment],
    ] as const

    for (const [field, enabled] of fields) {
      if (!enabled) {
        delete next[field]
      } else if (Object.prototype.hasOwnProperty.call(parsed.data, field)) {
        const value = parsed.data[field]?.trim()
        if (value) next[field] = value
        else delete next[field]
      }
    }

    if (!settings.saveFulfillment) {
      delete next.fulfillment
    } else if (Object.prototype.hasOwnProperty.call(parsed.data, "fulfillment")) {
      if (parsed.data.fulfillment) next.fulfillment = parsed.data.fulfillment
      else delete next.fulfillment
    }

    const fittedProfile = fitProfileToCookie(next)
    if (Object.keys(fittedProfile).length === 0) {
      cookieStore.delete(CUSTOMER_DATA_COOKIE_NAME)
      return true
    }

    cookieStore.set(CUSTOMER_DATA_COOKIE_NAME, encryptProfile(fittedProfile), {
      httpOnly: true,
      secure: true,
      sameSite: process.env.NODE_ENV === "development" ? "none" : "lax",
      path: "/",
      ...(settings.cookieMaxAgeDays === null ? {} : { maxAge: settings.cookieMaxAgeDays * 24 * 60 * 60 }),
    })
    return true
  } catch {
    return false
  }
}
