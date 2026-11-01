"use server"

import { Prisma } from "@prisma/client"
import { compare, hash } from "bcryptjs"
import { revalidatePath, updateTag } from "next/cache"
import { redirect } from "next/navigation"
import { z } from "zod"
import { prisma } from "@/lib/db"
import { signOut } from "@/auth"
import { requireAdmin } from "@/lib/admin-auth"
import { categoryFormSchema, hexColorSchema, productFormSchema } from "@/lib/schemas"
import { slugify } from "@/lib/slug"
import { sendTelegramOrder } from "@/lib/telegram"
import { encryptIntegrationSecret } from "@/lib/integrations"
import { logAppEvent } from "@/lib/app-logger"
import { consumeRateLimit } from "@/lib/rate-limit"
import { TELEGRAM_TEMPLATE_MAX_LENGTH } from "@/lib/telegram-template"
import { STORE_FOOTER_PAGES } from "@/lib/storefront-pages"

const imageListSchema = z.array(z.object({
  url: z.string().regex(/^\/(?:uploads|images)\/[A-Za-z0-9._/-]+$/).max(500),
  alt: z.string().trim().min(1).max(180),
})).min(1).max(8)

function field(formData: FormData, key: string) {
  const value = formData.get(key)
  return typeof value === "string" ? value.trim() : ""
}

function rawField(formData: FormData, key: string) {
  const value = formData.get(key)
  return typeof value === "string" ? value : ""
}

function localImage(value: string) {
  return !value || (/^\/(?:uploads|images)\/[A-Za-z0-9._/-]+$/.test(value) && !value.includes(".."))
}

function decimal(value: string) {
  return new Prisma.Decimal(value.replace(",", "."))
}

function safeInternalHref(value: string) {
  return value.startsWith("/") && !value.startsWith("//") && !value.includes("\\") && !value.toLowerCase().startsWith("/javascript:")
}

async function uniqueSlug(model: "product" | "category", label: string, currentId?: string) {
  const base = slugify(label) || "item"
  let slug = base
  let suffix = 2
  while (true) {
    const where = { slug, ...(currentId ? { id: { not: currentId } } : {}) }
    const found = model === "product"
      ? await prisma.product.findFirst({ where, select: { id: true } })
      : await prisma.category.findFirst({ where, select: { id: true } })
    if (!found) return slug
    slug = `${base}-${suffix++}`
  }
}

function refreshStorefront() {
  updateTag("nami-storefront")
  revalidatePath("/", "layout")
  revalidatePath("/catalog")
  revalidatePath("/admin", "layout")
}

export async function logoutAction() {
  await requireAdmin()
  await signOut({ redirectTo: "/admin/login" })
}

export async function saveProductAction(formData: FormData) {
  await requireAdmin()
  const parsed = productFormSchema.safeParse({
    id: field(formData, "id"),
    name: field(formData, "name"),
    shortDescription: field(formData, "shortDescription"),
    description: field(formData, "description"),
    ingredients: field(formData, "ingredients"),
    weightGrams: field(formData, "weightGrams"),
    pieces: field(formData, "pieces"),
    price: field(formData, "price"),
    oldPrice: field(formData, "oldPrice"),
    categoryId: field(formData, "categoryId"),
    status: field(formData, "status"),
    isNew: formData.get("isNew") === "on" ? "on" : "",
    isPopular: formData.get("isPopular") === "on" ? "on" : "",
    isPromotion: formData.get("isPromotion") === "on" ? "on" : "",
    images: field(formData, "images"),
  })
  if (!parsed.success) redirect("/admin/products?error=check-fields")

  let images: z.infer<typeof imageListSchema>
  try {
    images = imageListSchema.parse(JSON.parse(parsed.data.images))
  } catch {
    redirect("/admin/products?error=add-image")
  }
  const price = decimal(parsed.data.price)
  const oldPrice = parsed.data.oldPrice ? decimal(parsed.data.oldPrice) : null
  if (oldPrice && oldPrice.lessThanOrEqualTo(price)) redirect("/admin/products?error=old-price")
  const category = await prisma.category.findUnique({ where: { id: parsed.data.categoryId }, select: { id: true } })
  if (!category) redirect("/admin/products?error=category")

  const id = parsed.data.id || undefined
  const slug = await uniqueSlug("product", parsed.data.name, id)
  const name = parsed.data.name
  const productData = {
    name,
    slug,
    shortDescription: parsed.data.shortDescription || null,
    description: parsed.data.description,
    ingredients: parsed.data.ingredients || null,
    weightGrams: parsed.data.weightGrams ? Number.parseInt(parsed.data.weightGrams, 10) : null,
    pieces: parsed.data.pieces ? Number.parseInt(parsed.data.pieces, 10) : null,
    price,
    oldPrice,
    status: parsed.data.status,
    isNew: parsed.data.isNew === "on",
    isPopular: parsed.data.isPopular === "on",
    isPromotion: parsed.data.isPromotion === "on",
    categoryId: category.id,
  }

  await prisma.$transaction(async (tx) => {
    let productId = id
    if (productId) {
      await tx.product.update({ where: { id: productId }, data: productData })
      await tx.productImage.deleteMany({ where: { productId } })
    } else {
      const product = await tx.product.create({ data: productData, select: { id: true } })
      productId = product.id
    }
    await tx.productImage.createMany({ data: images.map((image, sortOrder) => ({ ...image, productId: productId!, sortOrder })) })
  })

  refreshStorefront()
  redirect("/admin/products?saved=1")
}

export async function deleteProductAction(formData: FormData) {
  await requireAdmin()
  const id = field(formData, "id")
  if (!z.string().uuid().safeParse(id).success) redirect("/admin/products?error=invalid-id")
  await prisma.product.delete({ where: { id } })
  refreshStorefront()
  redirect("/admin/products?deleted=1")
}

export async function updateProductStatusAction(formData: FormData) {
  await requireAdmin()
  const id = field(formData, "id")
  const status = field(formData, "status")
  if (!z.string().uuid().safeParse(id).success || !["ACTIVE", "OUT_OF_STOCK", "HIDDEN"].includes(status)) redirect("/admin/products?error=invalid-status")
  await prisma.product.update({ where: { id }, data: { status: status as "ACTIVE" | "OUT_OF_STOCK" | "HIDDEN" } })
  refreshStorefront()
  redirect("/admin/products?saved=1")
}

export async function saveCategoryAction(formData: FormData) {
  await requireAdmin()
  const parsed = categoryFormSchema.safeParse({
    id: field(formData, "id"),
    name: field(formData, "name"),
    description: field(formData, "description"),
    imageUrl: field(formData, "imageUrl"),
    sortOrder: field(formData, "sortOrder") || "0",
    isActive: formData.get("isActive") === "on" ? "on" : "",
  })
  if (!parsed.success || !localImage(parsed.data.imageUrl)) redirect("/admin/categories?error=check-fields")
  const id = parsed.data.id || undefined
  const data = {
    name: parsed.data.name,
    slug: await uniqueSlug("category", parsed.data.name, id),
    description: parsed.data.description || null,
    imageUrl: parsed.data.imageUrl || null,
    sortOrder: parsed.data.sortOrder,
    isActive: parsed.data.isActive === "on",
  }
  if (id) await prisma.category.update({ where: { id }, data })
  else await prisma.category.create({ data })
  refreshStorefront()
  redirect("/admin/categories?saved=1")
}

export async function deleteCategoryAction(formData: FormData) {
  await requireAdmin()
  const id = field(formData, "id")
  if (!z.string().uuid().safeParse(id).success) redirect("/admin/categories?error=invalid-id")
  const productCount = await prisma.product.count({ where: { categoryId: id } })
  if (productCount > 0) redirect("/admin/categories?error=category-not-empty")
  await prisma.category.delete({ where: { id } })
  refreshStorefront()
  redirect("/admin/categories?deleted=1")
}

export async function updateStoreSettingsAction(formData: FormData) {
  await requireAdmin()
  const name = field(formData, "name")
  const brandSubtitle = field(formData, "brandSubtitle")
  const tagline = field(formData, "tagline")
  const aboutTitle = field(formData, "aboutTitle")
  const aboutText = field(formData, "aboutText")
  const phone = field(formData, "phone")
  const address = field(formData, "address")
  const instagramUrl = field(formData, "instagramUrl")
  const vkUrl = field(formData, "vkUrl")
  const telegramUrl = field(formData, "telegramUrl")
  const whatsappUrl = field(formData, "whatsappUrl")
  const youtubeUrl = field(formData, "youtubeUrl")
  const email = field(formData, "email")
  const footerNote = field(formData, "footerNote")
  const logoUrl = field(formData, "logoUrl")
  const primaryColor = field(formData, "primaryColor")
  const secondaryColor = field(formData, "secondaryColor")
  const accentColor = field(formData, "accentColor")
  const timeZone = field(formData, "timeZone")
  const statusBannerMode = field(formData, "statusBannerMode")
  const statusBannerText = field(formData, "statusBannerText")
  const validText = name.length >= 2 && name.length <= 100 && brandSubtitle.length <= 80 && tagline.length <= 180 && aboutTitle.length <= 180 && aboutText.length <= 2000 && phone.length <= 32 && address.length <= 240
  const validUrls = [instagramUrl, vkUrl, telegramUrl, whatsappUrl, youtubeUrl].every((value) => !value || (() => { try { return new URL(value).protocol === "https:" } catch { return false } })())
  const validContacts = email.length <= 254 && (!email || z.string().email().safeParse(email).success) && footerNote.length <= 240
  const validStatusBanner = ["ALWAYS", "OPEN", "CLOSED", "HIDDEN"].includes(statusBannerMode) && statusBannerText.length <= 180
  let validTimeZone = false
  try { new Intl.DateTimeFormat("en-US", { timeZone }).format(new Date()); validTimeZone = true } catch { validTimeZone = false }
  if (!validText || !validUrls || !validContacts || !validTimeZone || !validStatusBanner || !hexColorSchema.safeParse(primaryColor).success || !hexColorSchema.safeParse(secondaryColor).success || !hexColorSchema.safeParse(accentColor).success || !localImage(logoUrl)) redirect("/admin/settings?error=check-fields")

  const contactFields = { instagramUrl: instagramUrl || null, vkUrl: vkUrl || null, telegramUrl: telegramUrl || null, whatsappUrl: whatsappUrl || null, youtubeUrl: youtubeUrl || null, email, footerNote }
  await prisma.storeSettings.upsert({
    where: { id: "default" },
    create: { id: "default", name, brandSubtitle, tagline, aboutTitle, aboutText, phone, address, ...contactFields, logoUrl: logoUrl || null, primaryColor, secondaryColor, accentColor, acceptingOrders: formData.get("acceptingOrders") === "on", timeZone, statusBannerMode, statusBannerText },
    update: { name, brandSubtitle, tagline, aboutTitle, aboutText, phone, address, ...contactFields, logoUrl: logoUrl || null, primaryColor, secondaryColor, accentColor, acceptingOrders: formData.get("acceptingOrders") === "on", timeZone, statusBannerMode, statusBannerText },
  })
  await logAppEvent({ level: "INFO", category: "admin", event: "store.brand_updated", message: "Store brand and public settings were updated.", route: "admin.settings" })
  refreshStorefront()
  redirect("/admin/settings?saved=1")
}

export async function updateFooterVisibilityAction(formData: FormData) {
  await requireAdmin()
  const footerVisibility = Object.fromEntries(
    STORE_FOOTER_PAGES.map(({ key }) => [key, formData.get(`footer-${key}`) === "on"]),
  )
  const serializedVisibility = JSON.stringify(footerVisibility)

  await prisma.storeSettings.upsert({
    where: { id: "default" },
    create: { id: "default", footerVisibility: serializedVisibility },
    update: { footerVisibility: serializedVisibility },
  })
  refreshStorefront()
  redirect("/admin/settings?saved=1")
}

export async function updateDeliverySettingsAction(formData: FormData) {
  await requireAdmin()
  const restaurantAddress = field(formData, "restaurantAddress")
  const latitudeRaw = field(formData, "latitude")
  const longitudeRaw = field(formData, "longitude")
  const radiusRaw = field(formData, "radiusKm")
  const extraKmFeeRaw = field(formData, "extraKmFee")
  const minimumRaw = field(formData, "minimumOrder")
  const decimalPattern = /^\d{1,8}(?:[.,]\d{1,2})?$/
  const latitude = latitudeRaw ? Number(latitudeRaw) : null
  const longitude = longitudeRaw ? Number(longitudeRaw) : null
  const radius = Number(radiusRaw)
  if (restaurantAddress.length > 300 || Boolean(latitudeRaw) !== Boolean(longitudeRaw) || (latitude !== null && (!Number.isFinite(latitude) || latitude < -90 || latitude > 90)) || (longitude !== null && (!Number.isFinite(longitude) || longitude < -180 || longitude > 180)) || !decimalPattern.test(radiusRaw) || radius <= 0 || radius > 150 || !decimalPattern.test(extraKmFeeRaw) || !decimalPattern.test(minimumRaw)) redirect("/admin/settings?error=delivery")

  await prisma.deliverySettings.upsert({
    where: { id: "default" },
    create: { id: "default", restaurantAddress, latitude, longitude, radiusKm: decimal(radiusRaw), extraKmFee: decimal(extraKmFeeRaw), minimumOrder: decimal(minimumRaw), deliveryEnabled: formData.get("deliveryEnabled") === "on", pickupEnabled: formData.get("pickupEnabled") === "on" },
    update: { restaurantAddress, latitude, longitude, radiusKm: decimal(radiusRaw), extraKmFee: decimal(extraKmFeeRaw), minimumOrder: decimal(minimumRaw), deliveryEnabled: formData.get("deliveryEnabled") === "on", pickupEnabled: formData.get("pickupEnabled") === "on" },
  })
  await logAppEvent({ level: "INFO", category: "admin", event: "delivery.settings_updated", message: "Delivery and pickup settings were updated.", route: "admin.settings", metadata: { hasRestaurantCoordinates: latitude !== null && longitude !== null, deliveryEnabled: formData.get("deliveryEnabled") === "on", pickupEnabled: formData.get("pickupEnabled") === "on" } })
  refreshStorefront()
  redirect("/admin/settings?saved=1")
}

export async function updatePaymentSettingsAction(formData: FormData) {
  await requireAdmin()
  const bankName = field(formData, "bankName")
  const recipientName = field(formData, "recipientName")
  const transferDetails = field(formData, "transferDetails")
  const instructions = field(formData, "instructions")
  const qrCodeImage = field(formData, "qrCodeImage")
  if (bankName.length > 100 || recipientName.length > 140 || transferDetails.length > 180 || instructions.length > 500 || !localImage(qrCodeImage)) redirect("/admin/settings?error=payment")
  await prisma.paymentSettings.upsert({
    where: { id: "default" },
    create: { id: "default", bankName, recipientName, transferDetails, instructions, qrCodeImage: qrCodeImage || null },
    update: { bankName, recipientName, transferDetails, instructions, qrCodeImage: qrCodeImage || null },
  })
  refreshStorefront()
  redirect("/admin/settings?saved=1")
}

function parseIntervals(value: string) {
  if (!value.trim()) return []
  return value.split(",").map((segment) => {
    const match = segment.trim().match(/^(\d{2}:\d{2})\s*[-–]\s*(\d{2}:\d{2})$/)
    if (!match) throw new Error("invalid-interval")
    const [startHour, startMinute] = match[1].split(":").map(Number)
    const [endHour, endMinute] = match[2].split(":").map(Number)
    const start = startHour * 60 + startMinute
    const end = endHour * 60 + endMinute
    if (start >= 24 * 60 || end >= 24 * 60 || end <= start) throw new Error("invalid-interval")
    return { open: match[1], close: match[2] }
  })
}

export async function updateWorkingHoursAction(formData: FormData) {
  await requireAdmin()
  const days = []
  try {
    for (let weekday = 0; weekday < 7; weekday += 1) {
      const isClosed = formData.get(`closed-${weekday}`) === "on"
      const intervals = parseIntervals(field(formData, `intervals-${weekday}`))
      if (!isClosed && intervals.length === 0) throw new Error("missing-hours")
      days.push({ weekday, isClosed, intervals })
    }
  } catch {
    redirect("/admin/settings?error=hours")
  }
  await prisma.$transaction(days.map((day) => prisma.workingHours.upsert({
    where: { weekday: day.weekday },
    create: { weekday: day.weekday, isClosed: day.isClosed, intervals: day.intervals as Prisma.InputJsonValue },
    update: { isClosed: day.isClosed, intervals: day.intervals as Prisma.InputJsonValue },
  })))
  refreshStorefront()
  redirect("/admin/settings?saved=1")
}

export async function updateIntegrationSettingsAction(formData: FormData) {
  await requireAdmin()
  const telegramBotToken = field(formData, "telegramBotToken")
  const telegramChatId = field(formData, "telegramChatId")
  const telegramOrderTemplate = rawField(formData, "telegramOrderTemplate")
  const yandexGeocoderApiKey = field(formData, "yandexGeocoderApiKey")
  const clearTelegramBotToken = formData.get("clearTelegramBotToken") === "on"
  const clearTelegramChatId = formData.get("clearTelegramChatId") === "on"
  const clearYandexGeocoderApiKey = formData.get("clearYandexGeocoderApiKey") === "on"

  const validTelegramToken = !telegramBotToken || /^\d+:[A-Za-z0-9_-]{20,}$/.test(telegramBotToken)
  const validChatId = !telegramChatId || /^-?\d{3,30}$/.test(telegramChatId) || /^@[A-Za-z0-9_]{5,32}$/.test(telegramChatId)
  const validTelegramTemplate = Boolean(telegramOrderTemplate.trim()) && telegramOrderTemplate.length <= TELEGRAM_TEMPLATE_MAX_LENGTH
  const validYandexKey = !yandexGeocoderApiKey || /^[A-Za-z0-9_-]{8,256}$/.test(yandexGeocoderApiKey)
  if (!validTelegramToken || !validChatId || !validYandexKey) redirect("/admin/settings?error=integration")
  if (!validTelegramTemplate) redirect("/admin/settings?error=telegram-template")
  if ((telegramBotToken || yandexGeocoderApiKey) && (!process.env.AUTH_SECRET || process.env.AUTH_SECRET.trim().length < 32)) {
    redirect("/admin/settings?error=auth-secret")
  }

  const current = await prisma.integrationSettings.findUnique({ where: { id: "default" } })
  let telegramBotTokenEncrypted = current?.telegramBotTokenEncrypted ?? null
  let yandexGeocoderKeyEncrypted = current?.yandexGeocoderKeyEncrypted ?? null
  try {
    if (clearTelegramBotToken) telegramBotTokenEncrypted = null
    else if (telegramBotToken) telegramBotTokenEncrypted = encryptIntegrationSecret(telegramBotToken)
    if (clearYandexGeocoderApiKey) yandexGeocoderKeyEncrypted = null
    else if (yandexGeocoderApiKey) yandexGeocoderKeyEncrypted = encryptIntegrationSecret(yandexGeocoderApiKey)
  } catch {
    redirect("/admin/settings?error=auth-secret")
  }

  await prisma.integrationSettings.upsert({
    where: { id: "default" },
    create: {
      id: "default",
      telegramBotTokenEncrypted,
      telegramChatId: clearTelegramChatId ? null : telegramChatId || null,
      telegramOrderTemplate,
      yandexGeocoderKeyEncrypted,
    },
    update: {
      telegramBotTokenEncrypted,
      telegramChatId: clearTelegramChatId ? null : telegramChatId || current?.telegramChatId || null,
      telegramOrderTemplate,
      yandexGeocoderKeyEncrypted,
    },
  })
  await logAppEvent({ level: "INFO", category: "admin", event: "integrations.settings_updated", message: "Integration settings were updated; secret values are not stored in logs.", route: "admin.settings", metadata: { yandexKeyChanged: Boolean(yandexGeocoderApiKey || clearYandexGeocoderApiKey), telegramTokenChanged: Boolean(telegramBotToken || clearTelegramBotToken) } })
  refreshStorefront()
  redirect("/admin/settings?saved=1")
}

export async function saveBannerAction(formData: FormData) {
  await requireAdmin()
  const id = field(formData, "id")
  const title = field(formData, "title")
  const description = field(formData, "description")
  const buttonText = field(formData, "buttonText")
  const href = field(formData, "href")
  const imageUrl = field(formData, "imageUrl")
  const imageAlt = field(formData, "imageAlt")
  const sortOrder = Number(field(formData, "sortOrder") || "0")
  const isActive = formData.get("isActive") === "on"
  if (title.length < 2 || title.length > 160 || description.length > 360 || buttonText.length > 60 || imageAlt.length > 180 || !Number.isInteger(sortOrder) || sortOrder < 0 || !safeInternalHref(href) || !localImage(imageUrl)) redirect("/admin/homepage?error=banner")
  const data = { title, description, buttonText: buttonText || "Смотреть меню", href, imageUrl, imageAlt: imageAlt || title, sortOrder, isActive }
  if (id) {
    if (!z.string().uuid().safeParse(id).success) redirect("/admin/homepage?error=banner")
    await prisma.banner.update({ where: { id }, data })
  } else {
    await prisma.banner.create({ data })
  }
  refreshStorefront()
  redirect("/admin/homepage?saved=1")
}

export async function deleteBannerAction(formData: FormData) {
  await requireAdmin()
  const id = field(formData, "id")
  if (!z.string().uuid().safeParse(id).success) redirect("/admin/homepage?error=invalid-id")
  await prisma.banner.delete({ where: { id } })
  refreshStorefront()
  redirect("/admin/homepage?deleted=1")
}

export async function saveHomeSectionsAction(formData: FormData) {
  await requireAdmin()
  let sections: Array<{ key: string; label: string; isActive: boolean; sortOrder: number }>
  try {
    const parsed = z.array(z.object({ key: z.string().min(1).max(40), label: z.string().trim().min(1).max(80), isActive: z.boolean(), sortOrder: z.number().int().min(0).max(100) })).min(1).max(12).parse(JSON.parse(field(formData, "sections")))
    const allowedKeys = new Set(["categories", "popular", "new", "promotions", "about"])
    if (new Set(parsed.map((section) => section.key)).size !== parsed.length || parsed.some((section) => !allowedKeys.has(section.key))) throw new Error("invalid-sections")
    sections = parsed
  } catch {
    redirect("/admin/homepage?error=sections")
  }
  await prisma.$transaction(sections.map((section) => prisma.homeSection.upsert({
    where: { key: section.key },
    create: section,
    update: { label: section.label, isActive: section.isActive, sortOrder: section.sortOrder },
  })))
  refreshStorefront()
  redirect("/admin/homepage?saved=1")
}

export async function deleteOrderAction(formData: FormData) {
  await requireAdmin()
  const id = field(formData, "id")
  if (!z.string().uuid().safeParse(id).success) redirect("/admin/orders?error=invalid-id")
  await prisma.order.delete({ where: { id } })
  revalidatePath("/admin/orders")
  redirect("/admin/orders?deleted=1")
}

export async function retryTelegramAction(formData: FormData) {
  await requireAdmin()
  const id = field(formData, "id")
  if (!z.string().uuid().safeParse(id).success) redirect("/admin/orders?error=invalid-id")
  const order = await prisma.order.findUnique({ where: { id }, include: { items: { orderBy: { productName: "asc" } } } })
  if (!order) redirect("/admin/orders?error=not-found")
  try {
    await sendTelegramOrder(order)
    await prisma.order.update({ where: { id }, data: { telegramSentAt: new Date(), telegramError: null } })
  } catch {
    await prisma.order.update({ where: { id }, data: { telegramError: "Не удалось отправить уведомление в Telegram." } })
    redirect("/admin/orders?error=telegram")
  }
  revalidatePath("/admin/orders")
  redirect("/admin/orders?saved=1")
}

export async function updateAdminAccountAction(formData: FormData) {
  const user = await requireAdmin()
  const admin = await prisma.admin.findUnique({
    where: { id: user.id },
    select: { id: true, email: true, passwordHash: true },
  })
  if (!admin) redirect("/admin/login")

  const currentPassword = rawField(formData, "currentPassword")
  const newEmail = field(formData, "newEmail").toLowerCase()
  const newPassword = rawField(formData, "newPassword")
  const confirmPassword = rawField(formData, "confirmPassword")
  const passwordRequested = Boolean(newPassword || confirmPassword)
  const emailChanged = Boolean(newEmail && newEmail !== admin.email.toLowerCase())

  if (newEmail && !z.string().email().max(254).safeParse(newEmail).success) {
    redirect("/admin/account?error=invalid-email")
  }
  if (passwordRequested && newPassword !== confirmPassword) {
    redirect("/admin/account?error=password-mismatch")
  }
  if (passwordRequested && ([...newPassword].length < 12 || Buffer.byteLength(newPassword, "utf8") > 72)) {
    redirect("/admin/account?error=weak-password")
  }
  if (!emailChanged && !passwordRequested) {
    redirect("/admin/account?error=no-changes")
  }
  if (!currentPassword || currentPassword.length > 200) {
    redirect("/admin/account?error=current-password")
  }
  if (!consumeRateLimit(`admin-account-change:${admin.id}`, 5, 15 * 60_000).allowed) {
    redirect("/admin/account?error=rate-limit")
  }
  if (!(await compare(currentPassword, admin.passwordHash))) {
    redirect("/admin/account?error=current-password")
  }

  const data: { email?: string; passwordHash?: string } = {}
  if (emailChanged) data.email = newEmail
  if (passwordRequested) data.passwordHash = await hash(newPassword, 12)

  try {
    await prisma.admin.update({ where: { id: admin.id }, data })
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      redirect("/admin/account?error=email-in-use")
    }
    throw error
  }

  await signOut({ redirectTo: "/admin/login?accountUpdated=1" })
}

const infoPageSchema = z.object({
  id: z.string().uuid().optional().or(z.literal("")),
  title: z.string().trim().min(2).max(120),
  slug: z.string().trim().max(80).optional().default(""),
  content: z.string().max(20000),
  sortOrder: z.coerce.number().int().min(0).max(10000),
})

function refreshInfoPages() {
  updateTag("nami-storefront")
  revalidatePath("/", "layout")
  revalidatePath("/admin/pages")
}

export async function saveInfoPageAction(formData: FormData) {
  await requireAdmin()
  const parsed = infoPageSchema.safeParse({
    id: rawField(formData, "id"),
    title: rawField(formData, "title"),
    slug: rawField(formData, "slug"),
    content: rawField(formData, "content").replace(/\r\n/g, "\n"),
    sortOrder: rawField(formData, "sortOrder") || "0",
  })
  if (!parsed.success) redirect("/admin/pages?error=check-fields")
  const { id, title, content, sortOrder } = parsed.data
  const slug = slugify(parsed.data.slug || title) || "page"
  const reserved = ["catalog", "product", "favorites", "history", "checkout", "admin", "api"]
  if (reserved.includes(slug)) redirect("/admin/pages?error=slug-reserved")
  const duplicate = await prisma.infoPage.findFirst({ where: { slug, ...(id ? { id: { not: id } } : {}) }, select: { id: true } })
  if (duplicate) redirect("/admin/pages?error=slug-in-use")
  const data = { title, slug, content, sortOrder, isPublished: formData.get("isPublished") === "on", showInFooter: formData.get("showInFooter") === "on" }
  if (id) await prisma.infoPage.update({ where: { id }, data })
  else await prisma.infoPage.create({ data })
  await logAppEvent({ level: "INFO", category: "admin", event: id ? "page.updated" : "page.created", message: "Information page was saved.", route: "admin.pages", metadata: { slug } })
  refreshInfoPages()
  redirect("/admin/pages?saved=1")
}

export async function deleteInfoPageAction(formData: FormData) {
  await requireAdmin()
  const id = rawField(formData, "id")
  if (!z.string().uuid().safeParse(id).success) redirect("/admin/pages?error=invalid-id")
  await prisma.infoPage.delete({ where: { id } }).catch(() => null)
  await logAppEvent({ level: "INFO", category: "admin", event: "page.deleted", message: "Information page was deleted.", route: "admin.pages" })
  refreshInfoPages()
  redirect("/admin/pages?deleted=1")
}
