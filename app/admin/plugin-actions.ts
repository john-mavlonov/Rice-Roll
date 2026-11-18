"use server"

import { revalidatePath, updateTag } from "next/cache"
import { redirect as nextRedirect } from "next/navigation"
import { z } from "zod"
import { getAdminPath } from "@/lib/admin-path"
import { requireAdmin } from "@/lib/admin-auth"
import { prisma } from "@/lib/db"
import { encryptIntegrationSecret } from "@/lib/integrations"
import { PREORDER_LEAD_TIME_OPTIONS } from "@/lib/schedule"
import { logAppEvent } from "@/lib/app-logger"
import { isLocalImageUrl } from "@/lib/media"

const retentionOptions = [7, 30, 90, 365] as const

function redirect(destination: string): never {
  const separator = destination.includes("?") ? "&" : "?"
  nextRedirect(`${destination}${separator}_notice=${crypto.randomUUID()}`)
}

async function refreshPluginPages(adminPath: string) {
  updateTag("nami-storefront")
  revalidatePath(`${adminPath}/plugins`)
  revalidatePath(`${adminPath}/plugins/customer-data`)
  revalidatePath(`${adminPath}/plugins/delivery`)
  revalidatePath(`${adminPath}/plugins/pickup`)
  revalidatePath(`${adminPath}/plugins/preorders`)
  revalidatePath(`${adminPath}/plugins/telegram`)
  revalidatePath(`${adminPath}/plugins/status-banner`)
  revalidatePath(`${adminPath}/plugins/payment`)
  revalidatePath(`${adminPath}/theme`)
  revalidatePath(`${adminPath}/settings`)
  revalidatePath("/", "layout")
  revalidatePath("/checkout")
  revalidatePath("/history")
}

export async function toggleCustomerDataCookiePluginAction(formData: FormData) {
  await requireAdmin()

  const adminPath = await getAdminPath()
  const value = formData.get("enabled")
  if (value !== "true" && value !== "false") redirect(`${adminPath}/plugins?error=plugin-settings`)
  const enabled = value === "true"

  await prisma.customerDataCookiePlugin.upsert({
    where: { id: "default" },
    create: { id: "default", enabled },
    update: { enabled },
  })

  await refreshPluginPages(adminPath)
  redirect(`${adminPath}/plugins?saved=1`)
}

export async function saveCustomerDataCookiePluginSettingsAction(formData: FormData) {
  await requireAdmin()

  const rawRetention = formData.get("cookieMaxAgeDays")
  const cookieMaxAgeDays = rawRetention === "session" ? null : Number(rawRetention)
  const parsed = z.object({
    saveName: z.boolean(),
    savePhone: z.boolean(),
    saveAddress: z.boolean(),
    saveComment: z.boolean(),
    saveFulfillment: z.boolean(),
    cookieMaxAgeDays: z.number().int().nullable(),
  }).safeParse({
    saveName: formData.get("saveName") === "on",
    savePhone: formData.get("savePhone") === "on",
    saveAddress: formData.get("saveAddress") === "on",
    saveComment: formData.get("saveComment") === "on",
    saveFulfillment: formData.get("saveFulfillment") === "on",
    cookieMaxAgeDays,
  })

  if (!parsed.success || (parsed.data.cookieMaxAgeDays !== null && !retentionOptions.includes(parsed.data.cookieMaxAgeDays as typeof retentionOptions[number]))) {
    const adminPath = await getAdminPath()
    redirect(`${adminPath}/plugins/customer-data?error=plugin-settings`)
  }

  await prisma.customerDataCookiePlugin.upsert({
    where: { id: "default" },
    create: { id: "default", ...parsed.data },
    update: parsed.data,
  })

  const adminPath = await getAdminPath()
  await refreshPluginPages(adminPath)
  redirect(`${adminPath}/plugins/customer-data?saved=1`)
}

function formField(formData: FormData, name: string) {
  const value = formData.get(name)
  return typeof value === "string" ? value.trim() : ""
}

function parsePluginEnabled(formData: FormData, adminPath: string, plugin: "delivery" | "pickup" | "preorders" | "telegram" | "status-banner" | "payment") {
  const value = formData.get("enabled")
  if (value !== "true" && value !== "false") redirect(`${adminPath}/plugins/${plugin}?error=plugin-settings`)
  return value === "true"
}

export async function toggleDeliveryPluginAction(formData: FormData) {
  await requireAdmin()
  const adminPath = await getAdminPath()
  const enabled = parsePluginEnabled(formData, adminPath, "delivery")

  await prisma.deliverySettings.upsert({
    where: { id: "default" },
    create: { id: "default", deliveryEnabled: enabled },
    update: { deliveryEnabled: enabled },
  })

  await refreshPluginPages(adminPath)
  redirect(`${adminPath}/plugins?saved=1`)
}

export async function togglePickupPluginAction(formData: FormData) {
  await requireAdmin()
  const adminPath = await getAdminPath()
  const enabled = parsePluginEnabled(formData, adminPath, "pickup")

  if (enabled) {
    const [settings, delivery] = await Promise.all([
      prisma.storeSettings.findUnique({ where: { id: "default" }, select: { address: true } }),
      prisma.deliverySettings.findUnique({ where: { id: "default" }, select: { restaurantAddress: true } }),
    ])
    const address = settings?.address.trim() || delivery?.restaurantAddress.trim() || ""
    if (!address) redirect(`${adminPath}/plugins/pickup?error=restaurant-address`)
    if (!settings?.address.trim()) {
      await prisma.storeSettings.upsert({
        where: { id: "default" },
        create: { id: "default", address },
        update: { address },
      })
    }
  }

  await prisma.deliverySettings.upsert({
    where: { id: "default" },
    create: { id: "default", pickupEnabled: enabled },
    update: { pickupEnabled: enabled },
  })

  await refreshPluginPages(adminPath)
  redirect(`${adminPath}/plugins?saved=1`)
}

export async function togglePreordersPluginAction(formData: FormData) {
  await requireAdmin()
  const adminPath = await getAdminPath()
  const enabled = parsePluginEnabled(formData, adminPath, "preorders")

  await prisma.storeSettings.upsert({
    where: { id: "default" },
    create: { id: "default", preordersEnabled: enabled },
    update: { preordersEnabled: enabled },
  })

  await refreshPluginPages(adminPath)
  redirect(`${adminPath}/plugins?saved=1`)
}

export async function toggleTelegramPluginAction(formData: FormData) {
  await requireAdmin()
  const adminPath = await getAdminPath()
  const enabled = parsePluginEnabled(formData, adminPath, "telegram")

  await prisma.integrationSettings.upsert({
    where: { id: "default" },
    create: { id: "default", telegramOrderNotificationsEnabled: enabled },
    update: { telegramOrderNotificationsEnabled: enabled },
  })

  await refreshPluginPages(adminPath)
  redirect(`${adminPath}/plugins?saved=1`)
}

export async function togglePaymentPluginAction(formData: FormData) {
  await requireAdmin()
  const adminPath = await getAdminPath()
  const enabled = parsePluginEnabled(formData, adminPath, "payment")

  await prisma.paymentSettings.upsert({
    where: { id: "default" },
    create: { id: "default", enabled },
    update: { enabled },
  })

  await refreshPluginPages(adminPath)
  redirect(`${adminPath}/plugins?saved=1`)
}

export async function savePaymentPluginSettingsAction(formData: FormData) {
  await requireAdmin()
  const adminPath = await getAdminPath()
  const bankName = formField(formData, "bankName")
  const recipientName = formField(formData, "recipientName")
  const transferPhone = formField(formData, "transferPhone")
  const transferCardNumber = formField(formData, "transferCardNumber")
  const transferDetails = formField(formData, "transferDetails")
  const instructions = formField(formData, "instructions")
  const qrCodeImage = formField(formData, "qrCodeImage")
  const deliveryCashEnabled = formData.getAll("deliveryCashEnabled").includes("true")
  const deliveryTransferEnabled = formData.getAll("deliveryTransferEnabled").includes("true")
  const pickupCashEnabled = formData.getAll("pickupCashEnabled").includes("true")
  const pickupTransferEnabled = formData.getAll("pickupTransferEnabled").includes("true")
  const showInstructions = formData.getAll("showInstructions").includes("true")

  if (
    bankName.length > 100
    || recipientName.length > 140
    || transferPhone.length > 40
    || transferCardNumber.length > 40
    || transferDetails.length > 180
    || instructions.length > 500
    || !isLocalImageUrl(qrCodeImage)
  ) redirect(`${adminPath}/plugins/payment?error=plugin-settings`)

  const delivery = await prisma.deliverySettings.findUnique({
    where: { id: "default" },
    select: { deliveryEnabled: true, pickupEnabled: true },
  })

  if (
    ((delivery?.deliveryEnabled ?? true) && !deliveryCashEnabled && !deliveryTransferEnabled)
    || ((delivery?.pickupEnabled ?? true) && !pickupCashEnabled && !pickupTransferEnabled)
  ) redirect(`${adminPath}/plugins/payment?error=payment-methods`)

  await prisma.paymentSettings.upsert({
    where: { id: "default" },
    create: {
      id: "default",
      bankName,
      recipientName,
      transferPhone,
      transferCardNumber,
      transferDetails,
      instructions,
      qrCodeImage: qrCodeImage || null,
      deliveryCashEnabled,
      deliveryTransferEnabled,
      pickupCashEnabled,
      pickupTransferEnabled,
      showInstructions,
    },
    update: {
      bankName,
      recipientName,
      transferPhone,
      transferCardNumber,
      transferDetails,
      instructions,
      qrCodeImage: qrCodeImage || null,
      deliveryCashEnabled,
      deliveryTransferEnabled,
      pickupCashEnabled,
      pickupTransferEnabled,
      showInstructions,
    },
  })

  await refreshPluginPages(adminPath)
  redirect(`${adminPath}/plugins/payment?saved=1`)
}

export async function toggleStatusBannerPluginAction(formData: FormData) {
  await requireAdmin()
  const adminPath = await getAdminPath()
  const enabled = parsePluginEnabled(formData, adminPath, "status-banner")

  await prisma.storeSettings.upsert({
    where: { id: "default" },
    create: { id: "default", statusBannerEnabled: enabled },
    update: { statusBannerEnabled: enabled },
  })

  await refreshPluginPages(adminPath)
  redirect(`${adminPath}/plugins?saved=1`)
}

export async function saveStatusBannerPluginSettingsAction(formData: FormData) {
  await requireAdmin()
  const adminPath = await getAdminPath()
  const mode = formField(formData, "statusBannerMode")
  const text = formField(formData, "statusBannerText")

  if (!["ALWAYS", "OPEN", "CLOSED"].includes(mode) || text.length > 180) {
    redirect(`${adminPath}/plugins/status-banner?error=plugin-settings`)
  }

  await prisma.storeSettings.upsert({
    where: { id: "default" },
    create: { id: "default", statusBannerMode: mode, statusBannerText: text },
    update: { statusBannerMode: mode, statusBannerText: text },
  })

  await refreshPluginPages(adminPath)
  redirect(`${adminPath}/plugins/status-banner?saved=1`)
}

export async function savePickupPluginSettingsAction(formData: FormData) {
  await requireAdmin()
  const adminPath = await getAdminPath()
  const address = formField(formData, "address")
  const pickupDiscountPercentRaw = formField(formData, "pickupDiscountPercent")
  const pickupDiscountPercent = Number(pickupDiscountPercentRaw)
  const currentDelivery = await prisma.deliverySettings.findUnique({ where: { id: "default" }, select: { pickupEnabled: true } })

  if (!/^[0-9]{1,3}$/.test(pickupDiscountPercentRaw) || !Number.isInteger(pickupDiscountPercent) || pickupDiscountPercent < 0 || pickupDiscountPercent > 100) {
    redirect(`${adminPath}/plugins/pickup?error=plugin-settings`)
  }
  if (address.length > 300 || (currentDelivery?.pickupEnabled && address.length < 6)) {
    redirect(`${adminPath}/plugins/pickup?error=restaurant-address`)
  }

  await prisma.$transaction([
    prisma.storeSettings.upsert({
      where: { id: "default" },
      create: { id: "default", address },
      update: { address },
    }),
    prisma.deliverySettings.upsert({
      where: { id: "default" },
      create: { id: "default", restaurantAddress: address, pickupDiscountPercent },
      update: { restaurantAddress: address, pickupDiscountPercent },
    }),
  ])

  await refreshPluginPages(adminPath)
  redirect(`${adminPath}/plugins/pickup?saved=1`)
}

export async function savePreordersPluginSettingsAction(formData: FormData) {
  await requireAdmin()
  const adminPath = await getAdminPath()
  const preorderIntervalMinutes = Number(formField(formData, "preorderIntervalMinutes"))
  const deliveryPreorderLeadMinutes = Number(formField(formData, "deliveryPreorderLeadMinutes"))
  const pickupPreorderLeadMinutes = Number(formField(formData, "pickupPreorderLeadMinutes"))
  const validLeadTimes = [deliveryPreorderLeadMinutes, pickupPreorderLeadMinutes].every((minutes) => PREORDER_LEAD_TIME_OPTIONS.some((option) => option === minutes))

  if (![10, 15, 30].includes(preorderIntervalMinutes) || !validLeadTimes) {
    redirect(`${adminPath}/plugins/preorders?error=plugin-settings`)
  }

  await prisma.storeSettings.upsert({
    where: { id: "default" },
    create: { id: "default", preorderIntervalMinutes, deliveryPreorderLeadMinutes, pickupPreorderLeadMinutes },
    update: { preorderIntervalMinutes, deliveryPreorderLeadMinutes, pickupPreorderLeadMinutes },
  })

  await refreshPluginPages(adminPath)
  redirect(`${adminPath}/plugins/preorders?saved=1`)
}

export async function saveDeliveryPluginSettingsAction(formData: FormData) {
  await requireAdmin()
  const adminPath = await getAdminPath()
  const radiusKmRaw = formField(formData, "radiusKm")
  const deliveryFeeRaw = formField(formData, "deliveryFee")
  const minimumOrderRaw = formField(formData, "minimumOrder")
  const minimumDeliveryOrderRaw = formField(formData, "minimumDeliveryOrder")
  const latitudeRaw = formField(formData, "latitude")
  const longitudeRaw = formField(formData, "longitude")
  const geocoderApiKey = formField(formData, "yandexGeocoderApiKey")
  const clearGeocoderApiKey = formData.get("clearYandexGeocoderApiKey") === "on"
  const decimalPattern = /^\d{1,8}(?:[.,]\d{1,2})?$/
  const latitude = latitudeRaw ? Number(latitudeRaw) : null
  const longitude = longitudeRaw ? Number(longitudeRaw) : null
  const radiusKm = Number(radiusKmRaw.replace(",", "."))
  const deliveryFee = deliveryFeeRaw.replace(",", ".")
  const minimumOrder = minimumOrderRaw.replace(",", ".")
  const minimumDeliveryOrder = minimumDeliveryOrderRaw.replace(",", ".")

  if (
    !decimalPattern.test(radiusKmRaw) || !Number.isFinite(radiusKm) || radiusKm <= 0 || radiusKm > 150
    || !decimalPattern.test(deliveryFeeRaw) || !decimalPattern.test(minimumOrderRaw) || !decimalPattern.test(minimumDeliveryOrderRaw)
    || Boolean(latitudeRaw) !== Boolean(longitudeRaw)
    || (latitude !== null && (!Number.isFinite(latitude) || latitude < -90 || latitude > 90))
    || (longitude !== null && (!Number.isFinite(longitude) || longitude < -180 || longitude > 180))
    || (geocoderApiKey && !/^[A-Za-z0-9_-]{8,256}$/.test(geocoderApiKey))
    || (geocoderApiKey && clearGeocoderApiKey)
  ) redirect(`${adminPath}/plugins/delivery?error=plugin-settings`)

  if ((geocoderApiKey || clearGeocoderApiKey) && (!process.env.AUTH_SECRET || process.env.AUTH_SECRET.trim().length < 32)) {
    redirect(`${adminPath}/plugins/delivery?error=auth-secret`)
  }

  const [currentStore, currentDelivery, currentIntegration] = await Promise.all([
    prisma.storeSettings.findUnique({ where: { id: "default" }, select: { address: true } }),
    prisma.deliverySettings.findUnique({ where: { id: "default" }, select: { restaurantAddress: true } }),
    prisma.integrationSettings.findUnique({ where: { id: "default" }, select: { yandexGeocoderKeyEncrypted: true } }),
  ])
  let yandexGeocoderKeyEncrypted = currentIntegration?.yandexGeocoderKeyEncrypted ?? null
  try {
    if (clearGeocoderApiKey) yandexGeocoderKeyEncrypted = null
    else if (geocoderApiKey) yandexGeocoderKeyEncrypted = encryptIntegrationSecret(geocoderApiKey)
  } catch {
    redirect(`${adminPath}/plugins/delivery?error=auth-secret`)
  }

  const shouldSaveGeocoderKey = Boolean(geocoderApiKey || clearGeocoderApiKey)
  await prisma.$transaction(async (tx) => {
    await tx.deliverySettings.upsert({
      where: { id: "default" },
      create: {
        id: "default",
        restaurantAddress: currentStore?.address || currentDelivery?.restaurantAddress || "",
        radiusKm,
        latitude,
        longitude,
        deliveryFee,
        minimumOrder,
        minimumDeliveryOrder,
        freeDeliveryThresholdEnabled: formData.get("freeDeliveryThresholdEnabled") === "on",
      },
      update: {
        radiusKm,
        latitude,
        longitude,
        deliveryFee,
        minimumOrder,
        minimumDeliveryOrder,
        freeDeliveryThresholdEnabled: formData.get("freeDeliveryThresholdEnabled") === "on",
      },
    })
    if (shouldSaveGeocoderKey) {
      await tx.integrationSettings.upsert({
        where: { id: "default" },
        create: { id: "default", yandexGeocoderKeyEncrypted },
        update: { yandexGeocoderKeyEncrypted },
      })
    }
  })

  await logAppEvent({ level: "INFO", category: "admin", event: "delivery.plugin_settings_updated", message: "Delivery plugin settings were updated without per-kilometer pricing.", route: "admin.plugins.delivery", metadata: { hasRestaurantCoordinates: latitude !== null && longitude !== null, geocoderKeyChanged: shouldSaveGeocoderKey } })
  await refreshPluginPages(adminPath)
  redirect(`${adminPath}/plugins/delivery?saved=1`)
}
