// Все функции этого файла выполняются только на сервере (Server Actions)
"use server"

// Prisma: тип Decimal для денег и ошибки базы
import { Prisma } from "@prisma/client"
// bcrypt: сравнение и хеширование паролей
import { compare, hash } from "bcryptjs"
// Сброс кэша страниц после изменений
import { revalidatePath, updateTag } from "next/cache"
// Перенаправление пользователя
import { redirect as nextRedirect } from "next/navigation"
// Библиотека проверки данных
import { z } from "zod"
// Клиент базы данных
import { prisma } from "@/lib/db"
// Нормализация и чтение пользовательского пути админки
import { ADMIN_NOT_FOUND_SLUG, getAdminPath, normalizeAdminPath } from "@/lib/admin-path"
// Выход из аккаунта
import { signOut } from "@/auth"
// Проверка, что действие выполняет администратор
import { requireAdmin } from "@/lib/admin-auth"
// Схемы проверки форм
import { categoryFormSchema, hexColorSchema, productFormSchema } from "@/lib/schemas"
// Превращение названия в адрес (slug)
import { slugify } from "@/lib/slug"
// Отправка заказа в Telegram
import { sendTelegramOrder } from "@/lib/telegram"
// Шифрование секретов интеграций
import { encryptIntegrationSecret } from "@/lib/integrations"
// Запись событий в журнал
import { logAppEvent } from "@/lib/app-logger"
// Ограничение частоты операций
import { consumeRateLimit } from "@/lib/rate-limit"
// Максимальная длина шаблона Telegram
import { TELEGRAM_TEMPLATE_MAX_LENGTH } from "@/lib/telegram-template"
// Список страниц футера
import { STORE_FOOTER_PAGES } from "@/lib/storefront-pages"
// Замена прежнего бренда в уже сохранённых текстах
import { replaceBrandName } from "@/lib/brand"
// Разрешённые иконки плавающей кнопки
import { CONTACT_WIDGET_SVG_MAX_BYTES, isContactWidgetIcon, sanitizeContactWidgetSvg } from "@/lib/contact-widget"
import { PREORDER_LEAD_TIME_OPTIONS } from "@/lib/schedule"

// Добавляем уникальный маркер к результату, чтобы повторное сохранение показывало новый toast.
function redirect(destination: string): never {
  if (destination.startsWith("/admin/") && destination.includes("?")) {
    const separator = destination.includes("?") ? "&" : "?"
    nextRedirect(`${destination}${separator}_notice=${Date.now().toString(36)}`)
  }
  nextRedirect(destination)
}

// Обновляет только сохранённые тексты, чтобы новое название бренда появилось в меню и контенте.
async function replaceStoredBrandCopy(tx: Prisma.TransactionClient, previousName: string, nextName: string) {
  const [products, categories, banners, infoPages, homeSections, productImages, payment, integrations] = await Promise.all([
    tx.product.findMany({ select: { id: true, name: true, shortDescription: true, description: true, ingredients: true } }),
    tx.category.findMany({ select: { id: true, name: true, description: true } }),
    tx.banner.findMany({ select: { id: true, title: true, description: true, imageAlt: true } }),
    tx.infoPage.findMany({ select: { id: true, title: true, content: true } }),
    tx.homeSection.findMany({ select: { id: true, label: true } }),
    tx.productImage.findMany({ select: { id: true, alt: true } }),
    tx.paymentSettings.findUnique({ where: { id: "default" }, select: { id: true, instructions: true } }),
    tx.integrationSettings.findUnique({ where: { id: "default" }, select: { id: true, telegramOrderTemplate: true } }),
  ])
  const updates: Promise<unknown>[] = []

  for (const product of products) {
    const data = {
      name: replaceBrandName(product.name, previousName, nextName),
      shortDescription: product.shortDescription === null ? null : replaceBrandName(product.shortDescription, previousName, nextName),
      description: replaceBrandName(product.description, previousName, nextName),
      ingredients: product.ingredients === null ? null : replaceBrandName(product.ingredients, previousName, nextName),
    }
    if (data.name !== product.name || data.shortDescription !== product.shortDescription || data.description !== product.description || data.ingredients !== product.ingredients) {
      updates.push(tx.product.update({ where: { id: product.id }, data }))
    }
  }
  for (const category of categories) {
    const data = {
      name: replaceBrandName(category.name, previousName, nextName),
      description: category.description === null ? null : replaceBrandName(category.description, previousName, nextName),
    }
    if (data.name !== category.name || data.description !== category.description) updates.push(tx.category.update({ where: { id: category.id }, data }))
  }
  for (const banner of banners) {
    const data = {
      title: replaceBrandName(banner.title, previousName, nextName),
      description: replaceBrandName(banner.description, previousName, nextName),
      imageAlt: replaceBrandName(banner.imageAlt, previousName, nextName),
    }
    if (data.title !== banner.title || data.description !== banner.description || data.imageAlt !== banner.imageAlt) updates.push(tx.banner.update({ where: { id: banner.id }, data }))
  }
  for (const page of infoPages) {
    const data = {
      title: replaceBrandName(page.title, previousName, nextName),
      content: replaceBrandName(page.content, previousName, nextName),
    }
    if (data.title !== page.title || data.content !== page.content) updates.push(tx.infoPage.update({ where: { id: page.id }, data }))
  }
  for (const section of homeSections) {
    const label = replaceBrandName(section.label, previousName, nextName)
    if (label !== section.label) updates.push(tx.homeSection.update({ where: { id: section.id }, data: { label } }))
  }
  for (const image of productImages) {
    const alt = replaceBrandName(image.alt, previousName, nextName)
    if (alt !== image.alt) updates.push(tx.productImage.update({ where: { id: image.id }, data: { alt } }))
  }
  if (payment) {
    const instructions = replaceBrandName(payment.instructions, previousName, nextName)
    if (instructions !== payment.instructions) updates.push(tx.paymentSettings.update({ where: { id: payment.id }, data: { instructions } }))
  }
  if (integrations) {
    const telegramOrderTemplate = replaceBrandName(integrations.telegramOrderTemplate, previousName, nextName)
    if (telegramOrderTemplate !== integrations.telegramOrderTemplate) updates.push(tx.integrationSettings.update({ where: { id: integrations.id }, data: { telegramOrderTemplate } }))
  }

  await Promise.all(updates)
}

// Схема списка фотографий товара: от 1 до 8 штук
const imageListSchema = z.array(z.object({
  // Адрес только внутри /uploads или /images, без посторонних символов
  url: z.string().regex(/^\/(?:uploads|images)\/[A-Za-z0-9._/-]+$/).max(500),
  // Описание фото обязательно (для доступности)
  alt: z.string().trim().min(1).max(180),
})).min(1).max(8)

// Читает текстовое поле формы и обрезает пробелы по краям
function field(formData: FormData, key: string) {
  // Значение поля
  const value = formData.get(key)
  // Возвращаем строку или пустую строку, если поля нет
  return typeof value === "string" ? value.trim() : ""
}

// Читает текстовое поле формы без обрезки пробелов (для паролей и шаблонов)
function rawField(formData: FormData, key: string) {
  // Значение поля
  const value = formData.get(key)
  // Возвращаем строку как есть
  return typeof value === "string" ? value : ""
}

// Проверяет, что адрес картинки локальный и безопасный (или пустой)
function localImage(value: string) {
  // Пусто или путь вида /uploads/... без ".."
  return !value || (/^\/(?:uploads|images)\/[A-Za-z0-9._/-]+$/.test(value) && !value.includes(".."))
}

// Превращает строку в Decimal (запятая заменяется на точку)
function decimal(value: string) {
  // Точный десятичный тип для денег
  return new Prisma.Decimal(value.replace(",", "."))
}


// Подбирает свободный slug: если занят, добавляет -2, -3 и так далее
async function uniqueSlug(model: "product" | "category", label: string, currentId?: string) {
  // Базовый slug из названия
  const base = slugify(label) || "item"
  // Кандидат на slug
  let slug = base
  // Следующий суффикс
  let suffix = 2
  // Повторяем, пока не найдём свободный
  while (true) {
    // Условие поиска: такой slug у другой записи
    const where = { slug, ...(currentId ? { id: { not: currentId } } : {}) }
    // Ищем запись с таким slug в нужной таблице
    const found = model === "product"
      ? await prisma.product.findFirst({ where, select: { id: true } })
      : await prisma.category.findFirst({ where, select: { id: true } })
    // Если не нашли — slug свободен
    if (!found) return slug
    // Иначе пробуем следующий вариант
    slug = `${base}-${suffix++}`
  }
}

// Сбрасывает кэш витрины, чтобы изменения сразу появились на сайте
function refreshStorefront() {
  // Сбрасываем данные витрины по метке
  updateTag("nami-storefront")
  // Обновляем все страницы сайта
  revalidatePath("/", "layout")
  // Обновляем каталог
  revalidatePath("/catalog")
  // Обновляем админку
  revalidatePath("/admin", "layout")
}

// Выход из админки
export async function logoutAction() {
  // Только для администратора
  await requireAdmin()
  // Завершаем сессию и ведём на страницу входа
  await signOut({ redirectTo: "/admin/login" })
}

// Создание и редактирование товара
export async function saveProductAction(formData: FormData) {
  // Только для администратора
  await requireAdmin()
  // Проверяем все поля формы схемой
  const parsed = productFormSchema.safeParse({
    // Идентификатор (пустой при создании)
    id: field(formData, "id"),
    // Название
    name: field(formData, "name"),
    // Короткое описание
    shortDescription: field(formData, "shortDescription"),
    // Полное описание
    description: field(formData, "description"),
    // Состав
    ingredients: field(formData, "ingredients"),
    // Вес
    weightGrams: field(formData, "weightGrams"),
    // Количество штук
    pieces: field(formData, "pieces"),
    // Цена
    price: field(formData, "price"),
    // Старая цена
    oldPrice: field(formData, "oldPrice"),
    // Категория
    categoryId: field(formData, "categoryId"),
    // Статус
    status: field(formData, "status"),
    // Флажки «Новинка», «Хит», «Акция»
    isNew: formData.get("isNew") === "on" ? "on" : "",
    isPopular: formData.get("isPopular") === "on" ? "on" : "",
    isPromotion: formData.get("isPromotion") === "on" ? "on" : "",
    // Фотографии в виде JSON
    images: field(formData, "images"),
  })
  // Если данные неверные — возвращаем на список с ошибкой
  if (!parsed.success) redirect("/admin/products?error=check-fields")

  // Список фотографий
  let images: z.infer<typeof imageListSchema>
  // Разбираем JSON и проверяем схемой
  try {
    images = imageListSchema.parse(JSON.parse(parsed.data.images))
  } catch {
    // Нужна хотя бы одна корректная фотография
    redirect("/admin/products?error=add-image")
  }
  // Цена как Decimal
  const price = decimal(parsed.data.price)
  // Старая цена как Decimal или пусто
  const oldPrice = parsed.data.oldPrice ? decimal(parsed.data.oldPrice) : null
  // Старая цена должна быть больше новой
  if (oldPrice && oldPrice.lessThanOrEqualTo(price)) redirect("/admin/products?error=old-price")
  // Проверяем, что категория существует
  const category = await prisma.category.findUnique({ where: { id: parsed.data.categoryId }, select: { id: true } })
  // Если категории нет — ошибка
  if (!category) redirect("/admin/products?error=category")

  // Идентификатор (если редактируем)
  const id = parsed.data.id || undefined
  // Уникальный slug по названию
  const slug = await uniqueSlug("product", parsed.data.name, id)
  // Название товара
  const name = parsed.data.name
  // Данные для сохранения
  const productData = {
    name,
    slug,
    // Пустые значения сохраняем как null
    shortDescription: parsed.data.shortDescription || null,
    description: parsed.data.description,
    ingredients: parsed.data.ingredients || null,
    // Числа переводим из строк
    weightGrams: parsed.data.weightGrams ? Number.parseInt(parsed.data.weightGrams, 10) : null,
    pieces: parsed.data.pieces ? Number.parseInt(parsed.data.pieces, 10) : null,
    price,
    oldPrice,
    status: parsed.data.status,
    // Флажки переводим в true/false
    isNew: parsed.data.isNew === "on",
    isPopular: parsed.data.isPopular === "on",
    isPromotion: parsed.data.isPromotion === "on",
    categoryId: category.id,
  }

  // Сохраняем товар и фото одной транзакцией (всё или ничего)
  await prisma.$transaction(async (tx) => {
    // Идентификатор товара
    let productId = id
    // Если редактируем
    if (productId) {
      // Обновляем товар
      await tx.product.update({ where: { id: productId }, data: productData })
      // Удаляем старые фото, чтобы записать новые
      await tx.productImage.deleteMany({ where: { productId } })
    } else {
      // Создаём новый товар
      const product = await tx.product.create({ data: productData, select: { id: true } })
      // Запоминаем его идентификатор
      productId = product.id
    }
    // Записываем фотографии с порядком показа
    await tx.productImage.createMany({ data: images.map((image, sortOrder) => ({ ...image, productId: productId!, sortOrder })) })
  })

  // Обновляем витрину
  refreshStorefront()
  // Возвращаем в список с сообщением об успехе
  redirect("/admin/products?saved=1")
}

// Удаление товара
export async function deleteProductAction(formData: FormData) {
  // Только для администратора
  await requireAdmin()
  // Идентификатор из формы
  const id = field(formData, "id")
  // Идентификатор должен быть UUID
  if (!z.string().uuid().safeParse(id).success) redirect("/admin/products?error=invalid-id")
  // Удаляем товар (фото удалятся каскадом)
  await prisma.product.delete({ where: { id } })
  // Обновляем витрину
  refreshStorefront()
  // Возвращаем в список
  redirect("/admin/products?deleted=1")
}

// Быстрая смена статуса товара (в продаже, нет в наличии, скрыт)
export async function updateProductStatusAction(formData: FormData) {
  // Только для администратора
  await requireAdmin()
  // Идентификатор товара
  const id = field(formData, "id")
  // Новый статус
  const status = field(formData, "status")
  // Проверяем идентификатор и допустимый статус
  if (!z.string().uuid().safeParse(id).success || !["ACTIVE", "OUT_OF_STOCK", "HIDDEN"].includes(status)) redirect("/admin/products?error=invalid-status")
  // Обновляем статус
  await prisma.product.update({ where: { id }, data: { status: status as "ACTIVE" | "OUT_OF_STOCK" | "HIDDEN" } })
  // Обновляем витрину
  refreshStorefront()
  // Возвращаем в список
  redirect("/admin/products?saved=1")
}

// Создание и редактирование категории
export async function saveCategoryAction(formData: FormData) {
  // Только для администратора
  await requireAdmin()
  // Проверяем поля формы
  const parsed = categoryFormSchema.safeParse({
    id: field(formData, "id"),
    name: field(formData, "name"),
    description: field(formData, "description"),
    imageUrl: field(formData, "imageUrl"),
    // Порядок по умолчанию 0
    sortOrder: field(formData, "sortOrder") || "0",
    isActive: formData.get("isActive") === "on" ? "on" : "",
  })
  // Неверные данные или небезопасная картинка — ошибка
  if (!parsed.success || !localImage(parsed.data.imageUrl)) redirect("/admin/categories?error=check-fields")
  // Идентификатор (если редактируем)
  const id = parsed.data.id || undefined
  // Данные для сохранения
  const data = {
    name: parsed.data.name,
    // Уникальный адрес
    slug: await uniqueSlug("category", parsed.data.name, id),
    description: parsed.data.description || null,
    imageUrl: parsed.data.imageUrl || null,
    sortOrder: parsed.data.sortOrder,
    isActive: parsed.data.isActive === "on",
  }
  // Обновляем или создаём
  if (id) await prisma.category.update({ where: { id }, data })
  else await prisma.category.create({ data })
  // Обновляем витрину
  refreshStorefront()
  // Возвращаем в список
  redirect("/admin/categories?saved=1")
}

// Удаление категории
export async function deleteCategoryAction(formData: FormData) {
  // Только для администратора
  await requireAdmin()
  // Идентификатор категории
  const id = field(formData, "id")
  // Должен быть UUID
  if (!z.string().uuid().safeParse(id).success) redirect("/admin/categories?error=invalid-id")
  // Считаем товары в категории
  const productCount = await prisma.product.count({ where: { categoryId: id } })
  // Непустую категорию удалять нельзя
  if (productCount > 0) redirect("/admin/categories?error=category-not-empty")
  // Удаляем категорию
  await prisma.category.delete({ where: { id } })
  // Обновляем витрину
  refreshStorefront()
  // Возвращаем в список
  redirect("/admin/categories?deleted=1")
}

// Сохранение URL-пути панели управления
export async function updateAdminPathAction(formData: FormData) {
  // Только для администратора
  await requireAdmin()
  // Нормализуем и проверяем путь из формы
  const adminPath = normalizeAdminPath(field(formData, "adminPath"))
  if (!adminPath) redirect("/admin/settings?error=admin-path")

  // Не занимаем адрес уже созданной информационной страницы
  if (adminPath !== "/admin") {
    const conflictingPage = await prisma.infoPage.findUnique({
      where: { slug: adminPath.slice(1) },
      select: { id: true },
    })
    if (conflictingPage) redirect("/admin/settings?error=admin-path-conflict")
  }

  // Настройка хранится отдельно от пользовательских данных и не меняет каталог
  await prisma.storeSettings.upsert({
    where: { id: "default" },
    create: { id: "default", adminPath },
    update: { adminPath },
  })
  await logAppEvent({ level: "INFO", category: "admin", event: "admin.path_updated", message: "Administrator URL path was updated.", route: "admin.settings" })
  revalidatePath("/admin", "layout")
  nextRedirect(`${adminPath}/settings?saved=1&_notice=${Date.now().toString(36)}`)
}

// Сохранение основных настроек магазина и оформления
export async function updateStoreSettingsAction(formData: FormData) {
  // Только для администратора
  await requireAdmin()
  // Читаем все поля формы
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
  const darkPrimaryColor = field(formData, "darkPrimaryColor")
  const darkSecondaryColor = field(formData, "darkSecondaryColor")
  const darkAccentColor = field(formData, "darkAccentColor")
  const lightBackgroundMode = field(formData, "lightBackgroundMode")
  const lightBackgroundColor = field(formData, "lightBackgroundColor")
  const lightBackgroundColor2 = field(formData, "lightBackgroundColor2")
  const lightBackgroundAngle = Number(field(formData, "lightBackgroundAngle"))
  const darkBackgroundMode = field(formData, "darkBackgroundMode")
  const darkBackgroundColor = field(formData, "darkBackgroundColor")
  const darkBackgroundColor2 = field(formData, "darkBackgroundColor2")
  const darkBackgroundAngle = Number(field(formData, "darkBackgroundAngle"))
  const footerColorLight = field(formData, "footerColorLight")
  const footerColorDark = field(formData, "footerColorDark")
  const defaultTheme = field(formData, "defaultTheme")
  const themeToggleEnabled = formData.get("themeToggleEnabled") === "on"
  const timeZone = field(formData, "timeZone")
  const statusBannerMode = field(formData, "statusBannerMode")
  const statusBannerText = field(formData, "statusBannerText")
  const contactWidgetEnabled = formData.get("contactWidgetEnabled") === "on"
  const contactWidgetUrl = field(formData, "contactWidgetUrl")
  const contactWidgetIcon = field(formData, "contactWidgetIcon")
  const contactWidgetLabel = field(formData, "contactWidgetLabel")
  const contactWidgetSvgFile = formData.get("contactWidgetSvgFile")
  const contactWidgetCustomSvgColor = field(formData, "contactWidgetCustomSvgColor")
  const contactWidgetCustomSvgSize = Number(field(formData, "contactWidgetCustomSvgSize"))
  const contactWidgetCustomSvgOffsetX = Number(field(formData, "contactWidgetCustomSvgOffsetX"))
  const contactWidgetCustomSvgOffsetY = Number(field(formData, "contactWidgetCustomSvgOffsetY"))
  if (contactWidgetSvgFile !== null && !(contactWidgetSvgFile instanceof File)) redirect("/admin/settings?error=contact-widget-svg")
  if (contactWidgetSvgFile instanceof File && contactWidgetSvgFile.size > 0 && (contactWidgetSvgFile.size > CONTACT_WIDGET_SVG_MAX_BYTES || (contactWidgetSvgFile.type !== "image/svg+xml" && !contactWidgetSvgFile.name.toLowerCase().endsWith(".svg")))) redirect("/admin/settings?error=contact-widget-svg")
  const preordersEnabled = formData.get("preordersEnabled") === "on"
  const preorderIntervalMinutes = Number(field(formData, "preorderIntervalMinutes"))
  const deliveryPreorderLeadMinutes = Number(field(formData, "deliveryPreorderLeadMinutes"))
  const pickupPreorderLeadMinutes = Number(field(formData, "pickupPreorderLeadMinutes"))
  const validPreorderInterval = [10, 15, 30].includes(preorderIntervalMinutes)
  const validPreorderLeadTimes = [deliveryPreorderLeadMinutes, pickupPreorderLeadMinutes].every((minutes) => PREORDER_LEAD_TIME_OPTIONS.some((option) => option === minutes))
  // Проверка длины текстовых полей
  const validText = name.length >= 2 && name.length <= 100 && brandSubtitle.length <= 80 && tagline.length <= 180 && aboutTitle.length <= 180 && aboutText.length <= 2000 && phone.length <= 32 && address.length <= 240
  // Ссылки на соцсети должны быть https или пустыми
  const validUrls = [instagramUrl, vkUrl, telegramUrl, whatsappUrl, youtubeUrl].every((value) => !value || (() => { try { return new URL(value).protocol === "https:" } catch { return false } })())
  // Проверка email и текста футера
  const validContacts = email.length <= 254 && (!email || z.string().email().safeParse(email).success) && footerNote.length <= 240
  // Проверка режима плашки статуса
  const validStatusBanner = ["ALWAYS", "OPEN", "CLOSED", "HIDDEN"].includes(statusBannerMode) && statusBannerText.length <= 180
  // Ссылка кнопки связи должна вести на сайт по HTTP(S); для включённой кнопки она обязательна
  const validContactWidgetUrl = contactWidgetUrl.length <= 2048 && (!contactWidgetUrl || (() => { try { const url = new URL(contactWidgetUrl); return url.protocol === "https:" || url.protocol === "http:" } catch { return false } })()) && (!contactWidgetEnabled || Boolean(contactWidgetUrl))
  const validContactWidgetIcon = isContactWidgetIcon(contactWidgetIcon)
  const validContactWidgetLabel = contactWidgetLabel.length <= 60
  const maxSvgOffset = Number.isInteger(contactWidgetCustomSvgSize) && contactWidgetCustomSvgSize >= 12 && contactWidgetCustomSvgSize <= 40 ? Math.max(0, Math.floor(56 / (2 * Math.SQRT2) - contactWidgetCustomSvgSize / 2)) : -1
  const validContactWidgetSvgAppearance = /^#[0-9a-f]{6}$/i.test(contactWidgetCustomSvgColor) && Number.isInteger(contactWidgetCustomSvgSize) && contactWidgetCustomSvgSize >= 12 && contactWidgetCustomSvgSize <= 40 && Number.isInteger(contactWidgetCustomSvgOffsetX) && Number.isInteger(contactWidgetCustomSvgOffsetY) && Math.abs(contactWidgetCustomSvgOffsetX) <= maxSvgOffset && Math.abs(contactWidgetCustomSvgOffsetY) <= maxSvgOffset
  // Проверка часового пояса
  let validTimeZone = false
  // Если браузерный API принимает пояс — он существует
  try { new Intl.DateTimeFormat("en-US", { timeZone }).format(new Date()); validTimeZone = true } catch { validTimeZone = false }
  // Проверка тёмной палитры, фона, футера и темы по умолчанию
  const validThemeColors = [darkPrimaryColor, darkSecondaryColor, darkAccentColor, lightBackgroundColor, lightBackgroundColor2, darkBackgroundColor, darkBackgroundColor2].every((color) => hexColorSchema.safeParse(color).success)
  const validFooterColors = [footerColorLight, footerColorDark].every((color) => !color || hexColorSchema.safeParse(color).success)
  const validBackgrounds = ["DEFAULT", "SOLID", "GRADIENT"].includes(lightBackgroundMode) && ["DEFAULT", "SOLID", "GRADIENT"].includes(darkBackgroundMode) && [lightBackgroundAngle, darkBackgroundAngle].every((angle) => Number.isInteger(angle) && angle >= 0 && angle <= 360)
  const validDefaultTheme = ["light", "dark", "system"].includes(defaultTheme)
  if (!validThemeColors || !validFooterColors || !validBackgrounds || !validDefaultTheme) redirect("/admin/settings?error=check-fields")
  if (!validContactWidgetSvgAppearance) redirect("/admin/settings?error=contact-widget-appearance")
  // Если хоть одна проверка не пройдена (включая цвета и логотип) — ошибка
  if (!validText || !validUrls || !validContacts || !validTimeZone || !validStatusBanner || !validContactWidgetUrl || !validContactWidgetIcon || !validContactWidgetLabel || !validPreorderInterval || !validPreorderLeadTimes || !hexColorSchema.safeParse(primaryColor).success || !hexColorSchema.safeParse(secondaryColor).success || !hexColorSchema.safeParse(accentColor).success || !localImage(logoUrl)) redirect("/admin/settings?error=check-fields")

  // Читаем прежнее название, чтобы синхронно заменить его в сохранённом контенте
  const currentSettings = await prisma.storeSettings.findUnique({ where: { id: "default" }, select: { name: true, contactWidgetCustomSvg: true } })
  const previousName = currentSettings?.name || "NAMI"
  const updateBrandCopy = (value: string) => replaceBrandName(value, previousName, name)
  let contactWidgetCustomSvg = formData.get("clearContactWidgetCustomSvg") === "on" ? null : currentSettings?.contactWidgetCustomSvg ?? null
  if (contactWidgetSvgFile instanceof File && contactWidgetSvgFile.size > 0) {
    const sanitizedSvg = sanitizeContactWidgetSvg(await contactWidgetSvgFile.text())
    if (!sanitizedSvg) redirect("/admin/settings?error=contact-widget-svg")
    contactWidgetCustomSvg = sanitizedSvg
  }
  // Контакты и брендинг; пустые соцсети сохраняем как null
  const storeSettingsData = {
    name,
    brandSubtitle: updateBrandCopy(brandSubtitle),
    tagline: updateBrandCopy(tagline),
    aboutTitle: updateBrandCopy(aboutTitle),
    aboutText: updateBrandCopy(aboutText),
    phone,
    address,
    instagramUrl: instagramUrl || null,
    vkUrl: vkUrl || null,
    telegramUrl: telegramUrl || null,
    whatsappUrl: whatsappUrl || null,
    youtubeUrl: youtubeUrl || null,
    email,
    footerNote: updateBrandCopy(footerNote),
    logoUrl: logoUrl || null,
    primaryColor,
    secondaryColor,
    accentColor,
    darkPrimaryColor,
    darkSecondaryColor,
    darkAccentColor,
    lightBackgroundMode,
    lightBackgroundColor,
    lightBackgroundColor2,
    lightBackgroundAngle,
    darkBackgroundMode,
    darkBackgroundColor,
    darkBackgroundColor2,
    darkBackgroundAngle,
    footerColorLight,
    footerColorDark,
    defaultTheme,
    themeToggleEnabled,
    acceptingOrders: formData.get("acceptingOrders") === "on",
    timeZone,
    statusBannerMode,
    statusBannerText: updateBrandCopy(statusBannerText),
    contactWidgetEnabled,
    contactWidgetUrl,
    contactWidgetIcon,
    contactWidgetCustomSvg,
    contactWidgetCustomSvgColor,
    contactWidgetCustomSvgSize,
    contactWidgetCustomSvgOffsetX,
    contactWidgetCustomSvgOffsetY,
    contactWidgetLabel,
    preordersEnabled,
    preorderIntervalMinutes,
    deliveryPreorderLeadMinutes,
    pickupPreorderLeadMinutes,
  }
  // Сохраняем настройки и связанные тексты атомарно
  await prisma.$transaction(async (tx) => {
    await tx.storeSettings.upsert({
      where: { id: "default" },
      create: { id: "default", ...storeSettingsData },
      update: storeSettingsData,
    })
    if (previousName !== name) await replaceStoredBrandCopy(tx, previousName, name)
  })
  // Записываем событие
  await logAppEvent({ level: "INFO", category: "admin", event: "store.brand_updated", message: "Store brand and public settings were updated.", route: "admin.settings" })
  // Обновляем витрину
  refreshStorefront()
  // Возвращаем на страницу настроек
  redirect("/admin/settings?saved=1")
}

// Сохраняет выбранные цвета для повторного применения в настройках бренда.
export async function saveBrandPaletteAction(
  _previousState: { status: "idle" | "success" | "error"; message: string },
  formData: FormData,
): Promise<{ status: "idle" | "success" | "error"; message: string }> {
  await requireAdmin()
  const name = field(formData, "brandPaletteName")
  const primaryColor = field(formData, "primaryColor")
  const secondaryColor = field(formData, "secondaryColor")
  const accentColor = field(formData, "accentColor")
  const validColors = [primaryColor, secondaryColor, accentColor].every((color) => hexColorSchema.safeParse(color).success)

  if (name.length < 2 || name.length > 40 || !validColors) {
    return { status: "error", message: "Укажите название до 40 символов и проверьте все три цвета." }
  }

  try {
    const existing = await prisma.brandPalette.findFirst({ where: { name }, select: { id: true } })
    const data = { name, primaryColor, secondaryColor, accentColor }
    if (existing) await prisma.brandPalette.update({ where: { id: existing.id }, data })
    else await prisma.brandPalette.create({ data })
  } catch (error) {
    await logAppEvent({ level: "ERROR", category: "admin", event: "brand.palette_save_failed", message: "Brand palette could not be saved.", route: "admin.settings", metadata: { errorType: error instanceof Error ? error.name : "UnknownError" } })
    return { status: "error", message: "Не удалось сохранить палитру. Попробуйте ещё раз." }
  }

  revalidatePath("/admin/settings")
  return { status: "success", message: "Палитра сохранена. Вы можете продолжить экспериментировать." }
}

// Какие страницы показывать в футере
export async function updateFooterVisibilityAction(formData: FormData) {
  // Только для администратора
  await requireAdmin()
  // Собираем объект {ключ страницы: показывать ли}
  const footerVisibility = Object.fromEntries(
    STORE_FOOTER_PAGES.map(({ key }) => [key, formData.get(`footer-${key}`) === "on"]),
  )
  // Сохраняем как JSON-строку
  const serializedVisibility = JSON.stringify(footerVisibility)

  // Создаём или обновляем настройки
  await prisma.storeSettings.upsert({
    where: { id: "default" },
    create: { id: "default", footerVisibility: serializedVisibility },
    update: { footerVisibility: serializedVisibility },
  })
  // Обновляем витрину
  refreshStorefront()
  // Возвращаем на страницу настроек
  redirect("/admin/settings?saved=1")
}

// Настройки доставки и самовывоза
export async function updateDeliverySettingsAction(formData: FormData) {
  await requireAdmin()

  const restaurantAddress = field(formData, "restaurantAddress")
  const latitudeRaw = field(formData, "latitude")
  const longitudeRaw = field(formData, "longitude")
  const radiusRaw = field(formData, "radiusKm")
  const extraKmFeeRaw = field(formData, "extraKmFee")
  const minimumRaw = field(formData, "minimumOrder")
  const calculationMode = field(formData, "calculationMode")
  const yandexGoPricingMode = field(formData, "yandexGoPricingMode")
  const yandexGoSubsidyPercentRaw = field(formData, "yandexGoSubsidyPercent")
  const yandexGoSubsidyMinimumOrderRaw = field(formData, "yandexGoSubsidyMinimumOrder")
  const yandexGoTaxiClass = field(formData, "yandexGoTaxiClass")
  const yandexGoCargoType = field(formData, "yandexGoCargoType")
  const yandexGoCargoLoadersRaw = field(formData, "yandexGoCargoLoaders")
  const yandexGoPackageLengthRaw = field(formData, "yandexGoPackageLength")
  const yandexGoPackageWidthRaw = field(formData, "yandexGoPackageWidth")
  const yandexGoPackageHeightRaw = field(formData, "yandexGoPackageHeight")
  const yandexGoPackageWeightRaw = field(formData, "yandexGoPackageWeight")
  const yandexGoOAuthToken = field(formData, "yandexGoOAuthToken")
  const clearYandexGoOAuthToken = formData.get("clearYandexGoOAuthToken") === "on"
  const deliveryPerKmEnabled = formData.get("deliveryPerKmEnabled") === "on"
  const freeDeliveryThresholdEnabled = formData.get("freeDeliveryThresholdEnabled") === "on"
  const deliveryEnabled = formData.get("deliveryEnabled") === "on"
  const pickupEnabled = formData.get("pickupEnabled") === "on"
  const yandexGoSubsidyPercent = Number(yandexGoSubsidyPercentRaw)
  const yandexGoCargoLoaders = Number(yandexGoCargoLoadersRaw)
  const latitude = latitudeRaw ? Number(latitudeRaw) : null
  const longitude = longitudeRaw ? Number(longitudeRaw) : null
  const radius = Number(radiusRaw)
  const packageDimensions = [yandexGoPackageLengthRaw, yandexGoPackageWidthRaw, yandexGoPackageHeightRaw].map(Number)
  const packageWeight = Number(yandexGoPackageWeightRaw)
  const decimalPattern = /^\d{1,8}(?:[.,]\d{1,2})?$/
  const validCalculationMode = calculationMode === "DISTANCE" || calculationMode === "YANDEX_GO"
  const validYandexGoPricingMode = yandexGoPricingMode === "PASS_THROUGH" || yandexGoPricingMode === "PERCENT_SUBSIDY"
  const validTaxiClass = ["courier", "express", "cargo"].includes(yandexGoTaxiClass)
  const validCargoType = ["van", "lcv_m", "lcv_l", "lcv_xl"].includes(yandexGoCargoType)
  const validPackage = packageDimensions.every((value) => Number.isFinite(value) && value > 0 && value <= 5)
    && Number.isFinite(packageWeight) && packageWeight > 0 && packageWeight <= 200
  const validToken = !yandexGoOAuthToken || (yandexGoOAuthToken.length <= 2048 && !/\s/.test(yandexGoOAuthToken))

  if (
    restaurantAddress.length > 300
    || Boolean(latitudeRaw) !== Boolean(longitudeRaw)
    || (latitude !== null && (!Number.isFinite(latitude) || latitude < -90 || latitude > 90))
    || (longitude !== null && (!Number.isFinite(longitude) || longitude < -180 || longitude > 180))
    || !decimalPattern.test(radiusRaw) || radius <= 0 || radius > 150
    || !decimalPattern.test(extraKmFeeRaw) || !decimalPattern.test(minimumRaw)
    || !validCalculationMode || !validYandexGoPricingMode
    || !decimalPattern.test(yandexGoSubsidyMinimumOrderRaw)
    || !/^\d{1,3}$/.test(yandexGoSubsidyPercentRaw) || !Number.isInteger(yandexGoSubsidyPercent) || yandexGoSubsidyPercent < 0 || yandexGoSubsidyPercent > 100
    || !validTaxiClass || !validCargoType
    || !/^\d$/.test(yandexGoCargoLoadersRaw) || !Number.isInteger(yandexGoCargoLoaders) || yandexGoCargoLoaders < 0 || yandexGoCargoLoaders > 2
    || ![yandexGoPackageLengthRaw, yandexGoPackageWidthRaw, yandexGoPackageHeightRaw, yandexGoPackageWeightRaw].every((value) => decimalPattern.test(value))
    || !validPackage || !validToken
    || (yandexGoOAuthToken && clearYandexGoOAuthToken)
  ) redirect("/admin/settings?error=delivery")

  if (yandexGoOAuthToken && (!process.env.AUTH_SECRET || process.env.AUTH_SECRET.trim().length < 32)) {
    redirect("/admin/settings?error=auth-secret")
  }

  const currentIntegration = await prisma.integrationSettings.findUnique({
    where: { id: "default" },
    select: { yandexGoOAuthTokenEncrypted: true },
  })
  let yandexGoOAuthTokenEncrypted = currentIntegration?.yandexGoOAuthTokenEncrypted ?? null
  try {
    if (clearYandexGoOAuthToken) yandexGoOAuthTokenEncrypted = null
    else if (yandexGoOAuthToken) yandexGoOAuthTokenEncrypted = encryptIntegrationSecret(yandexGoOAuthToken)
  } catch {
    redirect("/admin/settings?error=auth-secret")
  }

  await prisma.$transaction(async (tx) => {
    await tx.deliverySettings.upsert({
      where: { id: "default" },
      create: {
        id: "default", restaurantAddress, latitude, longitude,
        radiusKm: decimal(radiusRaw), extraKmFee: decimal(extraKmFeeRaw), minimumOrder: decimal(minimumRaw),
        deliveryPerKmEnabled, freeDeliveryThresholdEnabled, deliveryEnabled, pickupEnabled,
        calculationMode, yandexGoPricingMode, yandexGoSubsidyPercent,
        yandexGoSubsidyMinimumOrder: decimal(yandexGoSubsidyMinimumOrderRaw),
        yandexGoTaxiClass, yandexGoCargoType, yandexGoCargoLoaders,
        yandexGoProCourier: formData.get("yandexGoProCourier") === "on",
        yandexGoThermobag: formData.get("yandexGoThermobag") === "on",
        yandexGoAutoCourier: formData.get("yandexGoAutoCourier") === "on",
        yandexGoSkipDoorToDoor: formData.get("yandexGoSkipDoorToDoor") === "on",
        yandexGoPackageLength: decimal(yandexGoPackageLengthRaw),
        yandexGoPackageWidth: decimal(yandexGoPackageWidthRaw),
        yandexGoPackageHeight: decimal(yandexGoPackageHeightRaw),
        yandexGoPackageWeight: decimal(yandexGoPackageWeightRaw),
      },
      update: {
        restaurantAddress, latitude, longitude,
        radiusKm: decimal(radiusRaw), extraKmFee: decimal(extraKmFeeRaw), minimumOrder: decimal(minimumRaw),
        deliveryPerKmEnabled, freeDeliveryThresholdEnabled, deliveryEnabled, pickupEnabled,
        calculationMode, yandexGoPricingMode, yandexGoSubsidyPercent,
        yandexGoSubsidyMinimumOrder: decimal(yandexGoSubsidyMinimumOrderRaw),
        yandexGoTaxiClass, yandexGoCargoType, yandexGoCargoLoaders,
        yandexGoProCourier: formData.get("yandexGoProCourier") === "on",
        yandexGoThermobag: formData.get("yandexGoThermobag") === "on",
        yandexGoAutoCourier: formData.get("yandexGoAutoCourier") === "on",
        yandexGoSkipDoorToDoor: formData.get("yandexGoSkipDoorToDoor") === "on",
        yandexGoPackageLength: decimal(yandexGoPackageLengthRaw),
        yandexGoPackageWidth: decimal(yandexGoPackageWidthRaw),
        yandexGoPackageHeight: decimal(yandexGoPackageHeightRaw),
        yandexGoPackageWeight: decimal(yandexGoPackageWeightRaw),
      },
    })

    if (yandexGoOAuthToken || clearYandexGoOAuthToken) {
      await tx.integrationSettings.upsert({
        where: { id: "default" },
        create: { id: "default", yandexGoOAuthTokenEncrypted },
        update: { yandexGoOAuthTokenEncrypted },
      })
    }
  })

  await logAppEvent({ level: "INFO", category: "admin", event: "delivery.settings_updated", message: "Delivery and pickup settings were updated.", route: "admin.settings", metadata: { hasRestaurantCoordinates: latitude !== null && longitude !== null, deliveryEnabled, pickupEnabled, calculationMode, yandexGoPricingMode, yandexGoTokenChanged: Boolean(yandexGoOAuthToken || clearYandexGoOAuthToken) } })
  refreshStorefront()
  redirect("/admin/settings?saved=1")
}

// Настройки оплаты переводом
export async function updatePaymentSettingsAction(formData: FormData) {
  // Только для администратора
  await requireAdmin()
  // Читаем поля формы
  const bankName = field(formData, "bankName")
  const recipientName = field(formData, "recipientName")
  const transferDetails = field(formData, "transferDetails")
  const instructions = field(formData, "instructions")
  const showInstructions = formData.get("showInstructions") === "on"
  const qrCodeImage = field(formData, "qrCodeImage")
  // Проверяем длины и безопасность картинки QR
  if (bankName.length > 100 || recipientName.length > 140 || transferDetails.length > 180 || instructions.length > 500 || !localImage(qrCodeImage)) redirect("/admin/settings?error=payment")
  // Создаём или обновляем настройки оплаты
  await prisma.paymentSettings.upsert({
    where: { id: "default" },
  create: { id: "default", bankName, recipientName, transferDetails, instructions, showInstructions, qrCodeImage: qrCodeImage || null },
  update: { bankName, recipientName, transferDetails, instructions, showInstructions, qrCodeImage: qrCodeImage || null },

  })
  // Обновляем витрину
  refreshStorefront()
  // Возвращаем на страницу настроек
  redirect("/admin/settings?saved=1")
}

// Разбирает строку интервалов вида "11:00-15:00, 17:00-23:00"
function parseIntervals(value: string) {
  // Пустая строка — нет интервалов
  if (!value.trim()) return []
  // Разбиваем по запятым
  return value.split(",").map((segment) => {
    // Формат ЧЧ:ММ-ЧЧ:ММ (допускается длинное тире)
    const match = segment.trim().match(/^(\d{2}:\d{2})\s*[-–]\s*(\d{2}:\d{2})$/)
    // Неверный формат — ошибка
    if (!match) throw new Error("invalid-interval")
    // Часы и минуты начала
    const [startHour, startMinute] = match[1].split(":").map(Number)
    // Часы и минуты конца
    const [endHour, endMinute] = match[2].split(":").map(Number)
    // Начало в минутах от полуночи
    const start = startHour * 60 + startMinute
    // Конец в минутах от полуночи
    const end = endHour * 60 + endMinute
    // Время должно быть внутри суток и конец позже начала
    if (start >= 24 * 60 || end >= 24 * 60 || end <= start) throw new Error("invalid-interval")
    // Возвращаем интервал
    return { open: match[1], close: match[2] }
  })
}

// Сохранение графика работы на всю неделю
export async function updateWorkingHoursAction(formData: FormData) {
  // Только для администратора
  await requireAdmin()
  // Накопитель данных по дням
  const days = []
  // Разбираем 7 дней недели
  try {
    for (let weekday = 0; weekday < 7; weekday += 1) {
      // Отмечен ли день как выходной
      const isClosed = formData.get(`closed-${weekday}`) === "on"
      // Интервалы работы
      const intervals = parseIntervals(field(formData, `intervals-${weekday}`))
      // У рабочего дня должен быть хотя бы один интервал
      if (!isClosed && intervals.length === 0) throw new Error("missing-hours")
      // Добавляем день
      days.push({ weekday, isClosed, intervals })
    }
  } catch {
    // Ошибка в расписании
    redirect("/admin/settings?error=hours")
  }
  // Сохраняем все 7 дней одной транзакцией
  await prisma.$transaction(days.map((day) => prisma.workingHours.upsert({
    where: { weekday: day.weekday },
    create: { weekday: day.weekday, isClosed: day.isClosed, intervals: day.intervals as Prisma.InputJsonValue },
    update: { isClosed: day.isClosed, intervals: day.intervals as Prisma.InputJsonValue },
  })))
  // Обновляем витрину
  refreshStorefront()
  // Возвращаем на страницу настроек
  redirect("/admin/settings?saved=1")
}

// Настройки интеграций: Telegram и Яндекс
export async function updateIntegrationSettingsAction(formData: FormData) {
  // Только для администратора
  await requireAdmin()
  // Токен бота
  const telegramBotToken = field(formData, "telegramBotToken")
  // Идентификатор чата
  const telegramChatId = field(formData, "telegramChatId")
  // Шаблон сообщения (пробелы и переносы сохраняем)
  const telegramOrderTemplate = rawField(formData, "telegramOrderTemplate")
  const telegramOrderNotificationsEnabled = formData.get("telegramOrderNotificationsEnabled") === "on"
  // Ключ Яндекса
  const yandexGeocoderApiKey = field(formData, "yandexGeocoderApiKey")
  // Флажки «очистить сохранённое значение»
  const clearTelegramBotToken = formData.get("clearTelegramBotToken") === "on"
  const clearTelegramChatId = formData.get("clearTelegramChatId") === "on"
  const clearYandexGeocoderApiKey = formData.get("clearYandexGeocoderApiKey") === "on"

  // Токен бота: цифры, двоеточие, длинная строка
  const validTelegramToken = !telegramBotToken || /^\d+:[A-Za-z0-9_-]{20,}$/.test(telegramBotToken)
  // Chat ID: число или @имя канала
  const validChatId = !telegramChatId || /^-?\d{3,30}$/.test(telegramChatId) || /^@[A-Za-z0-9_]{5,32}$/.test(telegramChatId)
  // Шаблон не пустой и не длиннее лимита
  const validTelegramTemplate = Boolean(telegramOrderTemplate.trim()) && telegramOrderTemplate.length <= TELEGRAM_TEMPLATE_MAX_LENGTH
  // Ключ Яндекса: допустимые символы и длина
  const validYandexKey = !yandexGeocoderApiKey || /^[A-Za-z0-9_-]{8,256}$/.test(yandexGeocoderApiKey)
  // Неверные значения интеграций
  if (!validTelegramToken || !validChatId || !validYandexKey) redirect("/admin/settings?error=integration")
  // Неверный шаблон
  if (!validTelegramTemplate) redirect("/admin/settings?error=telegram-template")
  // Для шифрования секретов нужен AUTH_SECRET длиной от 32 символов
  if ((telegramBotToken || yandexGeocoderApiKey) && (!process.env.AUTH_SECRET || process.env.AUTH_SECRET.trim().length < 32)) {
    redirect("/admin/settings?error=auth-secret")
  }

  // Текущие сохранённые настройки
  const current = await prisma.integrationSettings.findUnique({ where: { id: "default" } })
  // По умолчанию оставляем прежние зашифрованные значения
  let telegramBotTokenEncrypted = current?.telegramBotTokenEncrypted ?? null
  let yandexGeocoderKeyEncrypted = current?.yandexGeocoderKeyEncrypted ?? null
  // Шифруем новые значения
  try {
    // Очистка или шифрование токена Telegram
    if (clearTelegramBotToken) telegramBotTokenEncrypted = null
    else if (telegramBotToken) telegramBotTokenEncrypted = encryptIntegrationSecret(telegramBotToken)
    // Очистка или шифрование ключа Яндекса
    if (clearYandexGeocoderApiKey) yandexGeocoderKeyEncrypted = null
    else if (yandexGeocoderApiKey) yandexGeocoderKeyEncrypted = encryptIntegrationSecret(yandexGeocoderApiKey)
  } catch {
    // Не удалось зашифровать — проблема с секретом
    redirect("/admin/settings?error=auth-secret")
  }

  // Сохраняем настройки (секреты только в зашифрованном виде)
  await prisma.integrationSettings.upsert({
    where: { id: "default" },
    create: {
      id: "default",
      telegramBotTokenEncrypted,
      // Chat ID: очищаем или берём новый
      telegramChatId: clearTelegramChatId ? null : telegramChatId || null,
      telegramOrderTemplate,
      telegramOrderNotificationsEnabled,
      yandexGeocoderKeyEncrypted,
    },
    update: {
      telegramBotTokenEncrypted,
      // Chat ID: очищаем, берём новый или оставляем прежний
      telegramChatId: clearTelegramChatId ? null : telegramChatId || current?.telegramChatId || null,
      telegramOrderTemplate,
      telegramOrderNotificationsEnabled,
      yandexGeocoderKeyEncrypted,
    },
  })
  // Записываем событие (значения секретов в журнал не попадают)
  await logAppEvent({ level: "INFO", category: "admin", event: "integrations.settings_updated", message: "Integration settings were updated; secret values are not stored in logs.", route: "admin.settings", metadata: { yandexKeyChanged: Boolean(yandexGeocoderApiKey || clearYandexGeocoderApiKey), telegramTokenChanged: Boolean(telegramBotToken || clearTelegramBotToken) } })
  // Обновляем витрину
  refreshStorefront()
  // Возвращаем на страницу настроек
  redirect("/admin/settings?saved=1")
}

// Создание и редактирование баннера главной страницы
export async function saveBannerAction(formData: FormData) {
  await requireAdmin()
  const id = field(formData, "id")
  const imageUrl = field(formData, "imageUrl")
  const tabletImageUrl = field(formData, "tabletImageUrl")
  const mobileImageUrl = field(formData, "mobileImageUrl")
  const overlayColor = field(formData, "overlayColor")
  const overlayOpacity = Number(field(formData, "overlayOpacity"))
  const sortOrder = Number(field(formData, "sortOrder") || "0")
  const isActive = formData.get("isActive") === "on"

  if (
    !imageUrl || !localImage(imageUrl) ||
    !localImage(tabletImageUrl) || !localImage(mobileImageUrl) ||
    !hexColorSchema.safeParse(overlayColor).success ||
    !Number.isInteger(overlayOpacity) || overlayOpacity < 0 || overlayOpacity > 100 ||
    !Number.isInteger(sortOrder) || sortOrder < 0 || sortOrder > 10000
  ) redirect("/admin/homepage?error=banner")

  const data = {
    title: "Баннер",
    description: "",
    buttonText: "",
    href: "/catalog",
    imageUrl,
    tabletImageUrl: tabletImageUrl || null,
    mobileImageUrl: mobileImageUrl || null,
    overlayColor,
    overlayOpacity,
    imageAlt: "Баннер",
    sortOrder,
    isActive,
  }

  if (id) {
    if (!z.string().uuid().safeParse(id).success) redirect("/admin/homepage?error=banner")
    await prisma.banner.update({ where: { id }, data })
  } else {
    await prisma.banner.create({ data })
  }

  refreshStorefront()
  redirect("/admin/homepage?saved=1")
}

// Удаление баннера
export async function deleteBannerAction(formData: FormData) {
  // Только для администратора
  await requireAdmin()
  // Идентификатор баннера
  const id = field(formData, "id")
  // Должен быть UUID
  if (!z.string().uuid().safeParse(id).success) redirect("/admin/homepage?error=invalid-id")
  // Удаляем баннер
  await prisma.banner.delete({ where: { id } })
  // Обновляем витрину
  refreshStorefront()
  // Возвращаем на страницу главной
  redirect("/admin/homepage?deleted=1")
}

// Порядок и видимость секций главной страницы
export async function saveHomeSectionsAction(formData: FormData) {
  // Только для администратора
  await requireAdmin()
  // Проверенный список секций
  let sections: Array<{ key: string; label: string; isActive: boolean; sortOrder: number }>
  // Разбираем JSON из формы
  try {
    // Схема: от 1 до 12 секций с корректными полями
    const parsed = z.array(z.object({ key: z.string().min(1).max(40), label: z.string().trim().min(1).max(80), isActive: z.boolean(), sortOrder: z.number().int().min(0).max(100) })).min(1).max(12).parse(JSON.parse(field(formData, "sections")))
    // Разрешённые ключи секций
    const allowedKeys = new Set(["categories", "popular", "new", "promotions", "about"])
    // Ключи не должны повторяться и должны быть из списка разрешённых
    if (new Set(parsed.map((section) => section.key)).size !== parsed.length || parsed.some((section) => !allowedKeys.has(section.key))) throw new Error("invalid-sections")
    // Принимаем список
    sections = parsed
  } catch {
    // Неверные данные секций
    redirect("/admin/homepage?error=sections")
  }
  // Сохраняем все секции одной транзакцией
  await prisma.$transaction(sections.map((section) => prisma.homeSection.upsert({
    where: { key: section.key },
    create: section,
    update: { label: section.label, isActive: section.isActive, sortOrder: section.sortOrder },
  })))
  // Обновляем витрину
  refreshStorefront()
  // Возвращаем на страницу главной
  redirect("/admin/homepage?saved=1")
}

// Удаление заказа
export async function deleteOrderAction(formData: FormData) {
  // Только для администратора
  await requireAdmin()
  // Идентификатор заказа
  const id = field(formData, "id")
  // Должен быть UUID
  if (!z.string().uuid().safeParse(id).success) redirect("/admin/orders?error=invalid-id")
  // Удаляем заказ (позиции удалятся каскадом)
  await prisma.order.delete({ where: { id } })
  // Обновляем список заказов
  revalidatePath("/admin/orders")
  // Возвращаем в список
  redirect("/admin/orders?deleted=1")
}

// Повторная отправка заказа в Telegram
export async function retryTelegramAction(formData: FormData) {
  // Только для администратора
  await requireAdmin()
  // Идентификатор заказа
  const id = field(formData, "id")
  // Должен быть UUID
  if (!z.string().uuid().safeParse(id).success) redirect("/admin/orders?error=invalid-id")
  // Загружаем заказ вместе с позициями
  const order = await prisma.order.findUnique({ where: { id }, include: { items: { orderBy: { productName: "asc" } } } })
  // Если заказа нет — ошибка
  if (!order) redirect("/admin/orders?error=not-found")
  // Пробуем отправить
  try {
  // Явный ручной повтор не зависит от автоматического переключателя
  const notificationSent = await sendTelegramOrder(order, { force: true })
  if (!notificationSent) throw new Error("Telegram is not configured")
  // Отмечаем успешную отправку
  await prisma.order.update({ where: { id }, data: { telegramSentAt: new Date(), telegramError: null } })

  } catch {
    // Сохраняем пометку об ошибке
    await prisma.order.update({ where: { id }, data: { telegramError: "Не удалось отправить уведомление в Telegram." } })
    // Показываем ошибку в списке
    redirect("/admin/orders?error=telegram")
  }
  // Обновляем список заказов
  revalidatePath("/admin/orders")
  // Возвращаем в список
  redirect("/admin/orders?saved=1")
}

// Смена email и пароля администратора
export async function updateAdminAccountAction(formData: FormData) {
  // Текущий администратор из сессии
  const user = await requireAdmin()
  // Загружаем его запись из базы
  const admin = await prisma.admin.findUnique({
    where: { id: user.id },
    select: { id: true, email: true, passwordHash: true },
  })
  // Если записи нет — на страницу входа
  if (!admin) redirect("/admin/login")

  // Текущий пароль для подтверждения
  const currentPassword = rawField(formData, "currentPassword")
  // Новый email (в нижнем регистре)
  const newEmail = field(formData, "newEmail").toLowerCase()
  // Новый пароль и его повтор
  const newPassword = rawField(formData, "newPassword")
  const confirmPassword = rawField(formData, "confirmPassword")
  // Хочет ли пользователь сменить пароль
  const passwordRequested = Boolean(newPassword || confirmPassword)
  // Изменился ли email
  const emailChanged = Boolean(newEmail && newEmail !== admin.email.toLowerCase())

  // Некорректный новый email
  if (newEmail && !z.string().email().max(254).safeParse(newEmail).success) {
    redirect("/admin/account?error=invalid-email")
  }
  // Пароли не совпадают
  if (passwordRequested && newPassword !== confirmPassword) {
    redirect("/admin/account?error=password-mismatch")
  }
  // Пароль слишком короткий (меньше 12 символов) или длиннее лимита bcrypt (72 байта)
  if (passwordRequested && ([...newPassword].length < 12 || Buffer.byteLength(newPassword, "utf8") > 72)) {
    redirect("/admin/account?error=weak-password")
  }
  // Менять нечего
  if (!emailChanged && !passwordRequested) {
    redirect("/admin/account?error=no-changes")
  }
  // Текущий пароль обязателен
  if (!currentPassword || currentPassword.length > 200) {
    redirect("/admin/account?error=current-password")
  }
  // Не более 5 попыток за 15 минут
  if (!consumeRateLimit(`admin-account-change:${admin.id}`, 5, 15 * 60_000).allowed) {
    redirect("/admin/account?error=rate-limit")
  }
  // Проверяем текущий пароль
  if (!(await compare(currentPassword, admin.passwordHash))) {
    redirect("/admin/account?error=current-password")
  }

  // Что именно обновляем
  const data: { email?: string; passwordHash?: string } = {}
  // Новый email
  if (emailChanged) data.email = newEmail
  // Новый хеш пароля (стоимость хеширования 12)
  if (passwordRequested) data.passwordHash = await hash(newPassword, 12)

  // Сохраняем изменения
  try {
    await prisma.admin.update({ where: { id: admin.id }, data })
  } catch (error) {
    // P2002 — такой email уже занят
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      redirect("/admin/account?error=email-in-use")
    }
    // Остальные ошибки пробрасываем дальше
    throw error
  }

  // После смены данных выходим из аккаунта, чтобы войти заново
  await signOut({ redirectTo: "/admin/login?accountUpdated=1" })
}

// Схема формы информационной страницы
const infoPageSchema = z.object({
  // Идентификатор (пусто при создании)
  id: z.string().uuid().optional().or(z.literal("")),
  // Заголовок
  title: z.string().trim().min(2).max(120),
  // Адрес страницы (необязательный)
  slug: z.string().trim().max(80).optional().default(""),
  // Содержимое до 20000 символов
  content: z.string().max(20000),
  // Порядок показа
  sortOrder: z.coerce.number().int().min(0).max(10000),
})

// Сбрасывает кэш после изменения информационных страниц
function refreshInfoPages() {
  // Сбрасываем данные витрины
  updateTag("nami-storefront")
  // Обновляем все страницы сайта
  revalidatePath("/", "layout")
  // Обновляем список страниц в админке
  revalidatePath("/admin/pages")
}

// Создание и редактирование информационной страницы
export async function saveInfoPageAction(formData: FormData) {
  // Только для администратора
  await requireAdmin()
  // Проверяем поля формы
  const parsed = infoPageSchema.safeParse({
    id: rawField(formData, "id"),
    title: rawField(formData, "title"),
    slug: rawField(formData, "slug"),
    // Приводим переносы строк к единому виду
    content: rawField(formData, "content").replace(/\r\n/g, "\n"),
    sortOrder: rawField(formData, "sortOrder") || "0",
  })
  // Неверные данные
  if (!parsed.success) redirect("/admin/pages?error=check-fields")
  // Распаковываем проверенные данные
  const { id, title, content, sortOrder } = parsed.data
  // Адрес: из поля slug или из заголовка
  const slug = slugify(parsed.data.slug || title) || "page"
  // Адреса, которые заняты системными страницами или панелью управления
  const reserved = ["catalog", "product", "favorites", "history", "checkout", "admin", "api", "uploads", ADMIN_NOT_FOUND_SLUG, (await getAdminPath()).slice(1)]
  // Зарезервированный адрес использовать нельзя
  if (reserved.includes(slug)) redirect("/admin/pages?error=slug-reserved")
  // Проверяем, что адрес не занят другой страницей
  const duplicate = await prisma.infoPage.findFirst({ where: { slug, ...(id ? { id: { not: id } } : {}) }, select: { id: true } })
  // Адрес занят
  if (duplicate) redirect("/admin/pages?error=slug-in-use")
  // Данные для сохранения
  const data = { title, slug, content, sortOrder, isPublished: formData.get("isPublished") === "on", showInFooter: formData.get("showInFooter") === "on" }
  // Обновляем или создаём
  if (id) await prisma.infoPage.update({ where: { id }, data })
  else await prisma.infoPage.create({ data })
  // Записываем событие
  await logAppEvent({ level: "INFO", category: "admin", event: id ? "page.updated" : "page.created", message: "Information page was saved.", route: "admin.pages", metadata: { slug } })
  // Обновляем кэш
  refreshInfoPages()
  // Возвращаем в список страниц
  redirect("/admin/pages?saved=1")
}

// Удаление информационной страницы
export async function deleteInfoPageAction(formData: FormData) {
  // Только для администратора
  await requireAdmin()
  // Идентификатор страницы
  const id = rawField(formData, "id")
  // Должен быть UUID
  if (!z.string().uuid().safeParse(id).success) redirect("/admin/pages?error=invalid-id")
  // Удаляем страницу; если её уже нет — не считаем ошибкой
  await prisma.infoPage.delete({ where: { id } }).catch(() => null)
  // Записываем событие
  await logAppEvent({ level: "INFO", category: "admin", event: "page.deleted", message: "Information page was deleted.", route: "admin.pages" })
  // Обновляем кэш
  refreshInfoPages()
  // Возвращаем в список страниц
  redirect("/admin/pages?deleted=1")
}
