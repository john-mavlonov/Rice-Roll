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
import { deleteUnusedUpload } from "@/lib/media"
// Нормализация и чтение пользовательского пути админки
import { ADMIN_NOT_FOUND_SLUG, getAdminPath, invalidateAdminPathCache, normalizeAdminPath, resolveAdminRedirect } from "@/lib/admin-path"
// Выход из аккаунта
import { signOut } from "@/auth"
// Проверка, что действие выполняет администратор
import { requireAdmin } from "@/lib/admin-auth"
// Схемы проверки форм
import { categoryFormSchema, hexColorSchema, productFormSchema, productImageListSchema } from "@/lib/schemas"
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
import { getUnknownTelegramTemplateVariables, TELEGRAM_TEMPLATE_MAX_LENGTH } from "@/lib/telegram-template"
// Список страниц футера
import { STORE_FOOTER_PAGES } from "@/lib/storefront-pages"
// Замена прежнего бренда в уже сохранённых текстах
import { replaceBrandName } from "@/lib/brand"
// Разрешённые иконки плавающей кнопки
import { CONTACT_WIDGET_SVG_MAX_BYTES, isContactWidgetIcon, sanitizeContactWidgetSvg } from "@/lib/contact-widget"
import { getInfoPageTextLength, sanitizeInfoPageContent } from "@/lib/info-page-content"
import { isSafeStoreHref } from "@/lib/navigation-links"
import { isSafeGridCssValue } from "@/lib/category-grid"

// Приводим старые внутренние адреса админки к текущему пути и добавляем маркер уведомления.
async function redirectAdminAction(destination: string): Promise<never> {
  const adminPath = await getAdminPath()
  const resolvedDestination = resolveAdminRedirect(destination, adminPath)
  const isAdminDestination = resolvedDestination === adminPath || resolvedDestination.startsWith(`${adminPath}/`)

  if (resolvedDestination.includes("?") && (isAdminDestination || resolvedDestination.includes("/plugins/"))) {
    const separator = resolvedDestination.includes("?") ? "&" : "?"
    const notice = resolvedDestination.includes("/plugins/") ? crypto.randomUUID() : Date.now().toString(36)
    nextRedirect(`${resolvedDestination}${separator}_notice=${notice}`)
  }

  nextRedirect(resolvedDestination)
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

async function cleanupRemovedUploads(urls: string[]) {
  const unique = [...new Set(urls.filter(url => url.startsWith("/uploads/") && !url.includes("..")))]
  const results = await Promise.allSettled(unique.map(url => deleteUnusedUpload(url)))
  const failedCount = results.filter(result => result.status === "rejected").length
  if (failedCount) {
    try {
      await logAppEvent({
        level: "WARN",
        category: "media",
        event: "media.cleanup_failed",
        message: "Some unused product image files could not be removed after a catalog change.",
        route: "admin.products",
        metadata: { failedCount },
      })
    } catch { /* Ошибка очистки не должна отменять уже сохранённое изменение товара. */ }
  }
}

// Превращает строку в Decimal (запятая заменяется на точку)
function decimal(value: string) {
  // Точный десятичный тип для денег
  return new Prisma.Decimal(value.replace(",", "."))
}


// Сохраняет безопасные параметры списка (поиск, сортировка, страница, perPage) при редиректе
function withReturnQuery(pathname: string, statusQuery: string, formData: FormData) {
  const params = new URLSearchParams()
  const raw = field(formData, "returnQuery")
  if (raw) {
    const incoming = new URLSearchParams(raw)
    for (const key of ["q", "sort", "page", "perPage"]) {
      const value = incoming.get(key)
      if (value && value.length <= 120) params.set(key, value)
    }
  }
  const extra = new URLSearchParams(statusQuery)
  for (const [key, value] of extra.entries()) params.set(key, value)
  return `${pathname}?${params.toString()}`
}

// Подбирает свободный slug (не длиннее 120 символов): если занят, добавляет -2, -3 и так далее
async function uniqueSlug(model: "product" | "category", label: string, currentId?: string) {
  // Базовый slug из названия
  const base = (slugify(label) || "item").slice(0, 120)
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
    // Иначе пробуем следующий вариант, гарантируя длину <= 120
    const suffixText = `-${suffix++}`
    slug = `${base.slice(0, Math.max(1, 120 - suffixText.length))}${suffixText}`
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
  await signOut({ redirectTo: `${await getAdminPath()}/login` })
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
  if (!parsed.success) return { field: String(parsed.error.issues[0]?.path[0] ?? ""), error: parsed.error.issues[0]?.message ?? "Проверьте поля" }

  // Список фотографий
  let images: z.infer<typeof productImageListSchema>
  // Разбираем JSON и проверяем схемой
  try {
    images = productImageListSchema.parse(JSON.parse(parsed.data.images))
  } catch {
    // Проверяем корректность списка фотографий
    return { field: "images", error: "Список фотографий некорректен. Проверьте изображения и повторите попытку." }
  }
  // Цена как Decimal
  const price = decimal(parsed.data.price)
  if (price.lessThanOrEqualTo(0)) return { field: "price", error: "Цена должна быть больше нуля." }
  // Старая цена как Decimal или пусто
  const oldPrice = parsed.data.oldPrice ? decimal(parsed.data.oldPrice) : null
  // Старая цена должна быть больше новой
  if (oldPrice && oldPrice.lessThanOrEqualTo(price)) return { field: "oldPrice", error: "Старая цена должна быть выше текущей." }
  // Проверяем, что категория существует
  const category = await prisma.category.findUnique({ where: { id: parsed.data.categoryId }, select: { id: true } })
  // Если категории нет — ошибка
  if (!category) return { field: "categoryId", error: "Выберите существующую категорию." }

  // Идентификатор (если редактируем)
  const id = parsed.data.id || undefined
  const existingProduct = id
    ? await prisma.product.findUnique({ where: { id }, select: { name: true, slug: true } })
    : null
  if (id && !existingProduct) return { field: "form", error: "Товар не найден — возможно, он уже был удалён." }
  // Название товара
  const name = parsed.data.name
  // Сохраняем прежний slug, если название не менялось
  let slug = existingProduct && existingProduct.name === name
    ? existingProduct.slug
    : await uniqueSlug("product", name, id)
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

  // Сохраняем прежние адреса до транзакции, чтобы после успешного обновления удалить только неиспользуемые файлы.
  const previousImageUrls = id
    ? (await prisma.productImage.findMany({ where: { productId: id }, select: { url: true } })).map(image => image.url)
    : []

  // Сохраняем товар и фото одной транзакцией (с повтором при редкой коллизии slug)
  const runTransaction = async () => {
    await prisma.$transaction(async (tx) => {
      const pickup = await tx.deliverySettings.findUnique({ where: { id: "default" }, select: { pickupEnabled: true } })
      const exclusion = (pickup?.pickupEnabled ?? true) && formData.has("pickupFieldPresent")
        ? { excludeFromPickupDiscount: formData.get("excludeFromPickupDiscount") === "on" } : {}
      let productId = id
      if (productId) {
        await tx.product.update({ where: { id: productId }, data: { ...productData, slug, ...exclusion } })
        await tx.productImage.deleteMany({ where: { productId } })
      } else {
        const product = await tx.product.create({ data: { ...productData, slug, ...exclusion }, select: { id: true } })
        productId = product.id
      }
      await tx.productImage.createMany({ data: images.map((image, sortOrder) => ({ ...image, productId: productId!, sortOrder })) })
    })
  }

  try {
    await runTransaction()
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (error.code === "P2002") {
        slug = await uniqueSlug("product", name, id)
        try {
          await runTransaction()
        } catch {
          return { field: "name", error: "Не удалось подобрать уникальный адрес товара. Попробуйте ещё раз." }
        }
      } else if (error.code === "P2025") {
        return { field: "form", error: "Товар не найден — возможно, он уже был удалён." }
      } else if (error.code === "P2003") {
        return { field: "categoryId", error: "Выберите существующую категорию." }
      } else {
        throw error
      }
    } else {
      throw error
    }
  }

  const retainedImageUrls = new Set(images.map(image => image.url))
  await cleanupRemovedUploads(previousImageUrls.filter(url => !retainedImageUrls.has(url)))

  // Обновляем витрину
  refreshStorefront()
  // Возвращаем в список с сообщением об успехе
  return redirectAdminAction(withReturnQuery("/admin/products", "saved=1", formData))
}

// Удаление товара
export async function deleteProductAction(formData: FormData) {
  // Только для администратора
  await requireAdmin()
  // Идентификатор из формы
  const id = field(formData, "id")
  // Идентификатор должен быть UUID
  if (!z.string().uuid().safeParse(id).success) return redirectAdminAction(withReturnQuery("/admin/products", "error=invalid-id", formData))
  // Запоминаем адреса фото до каскадного удаления связей.
  const imageUrls = (await prisma.productImage.findMany({ where: { productId: id }, select: { url: true } })).map(image => image.url)
  // Удаляем товар (фото удалятся каскадом; исторические OrderItem остаются)
  try {
    await prisma.product.delete({ where: { id } })
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2025") {
      return redirectAdminAction(withReturnQuery("/admin/products", "error=invalid-id", formData))
    }
    throw error
  }
  await cleanupRemovedUploads(imageUrls)
  // Обновляем витрину
  refreshStorefront()
  // Возвращаем в список
  return redirectAdminAction(withReturnQuery("/admin/products", "deleted=1", formData))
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
  if (!z.string().uuid().safeParse(id).success || !["ACTIVE", "OUT_OF_STOCK", "HIDDEN"].includes(status)) return redirectAdminAction(withReturnQuery("/admin/products", "error=invalid-status", formData))
  // Обновляем статус
  try {
    await prisma.product.update({ where: { id }, data: { status: status as "ACTIVE" | "OUT_OF_STOCK" | "HIDDEN" } })
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2025") {
      return redirectAdminAction(withReturnQuery("/admin/products", "error=invalid-id", formData))
    }
    throw error
  }
  // Обновляем витрину
  refreshStorefront()
  // Возвращаем в список
  return redirectAdminAction(withReturnQuery("/admin/products", "saved=1", formData))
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
  if (!parsed.success || !localImage(parsed.data.imageUrl)) return redirectAdminAction(withReturnQuery("/admin/categories", "error=check-fields", formData))
  // Идентификатор (если редактируем)
  const id = parsed.data.id || undefined
  const previousCategory = id
    ? await prisma.category.findUnique({ where: { id }, select: { name: true, slug: true, imageUrl: true } })
    : null
  if (id && !previousCategory) return redirectAdminAction(withReturnQuery("/admin/categories", "error=invalid-id", formData))
  // Сохраняем прежний slug, если название категории не изменилось
  let slug = previousCategory && previousCategory.name === parsed.data.name
    ? previousCategory.slug
    : await uniqueSlug("category", parsed.data.name, id)
  // Данные для сохранения
  const data = {
    name: parsed.data.name,
    slug,
    description: parsed.data.description || null,
    imageUrl: parsed.data.imageUrl || null,
    sortOrder: parsed.data.sortOrder,
    isActive: parsed.data.isActive === "on",
  }
  const persistCategory = async () => {
    if (id) await prisma.category.update({ where: { id }, data: { ...data, slug } })
    else await prisma.category.create({ data: { ...data, slug } })
  }
  try {
    await persistCategory()
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (error.code === "P2002") {
        slug = await uniqueSlug("category", parsed.data.name, id)
        try {
          await persistCategory()
        } catch {
          return redirectAdminAction(withReturnQuery("/admin/categories", "error=check-fields", formData))
        }
      } else if (error.code === "P2025") {
        return redirectAdminAction(withReturnQuery("/admin/categories", "error=invalid-id", formData))
      } else {
        throw error
      }
    } else {
      throw error
    }
  }
  if (previousCategory?.imageUrl && previousCategory.imageUrl !== data.imageUrl) {
    try { await deleteUnusedUpload(previousCategory.imageUrl) } catch { /* Очистка файла не критична */ }
  }
  // Обновляем витрину
  refreshStorefront()
  // Возвращаем в список
  return redirectAdminAction(withReturnQuery("/admin/categories", "saved=1", formData))
}

// Удаление категории
export async function deleteCategoryAction(formData: FormData) {
  // Только для администратора
  await requireAdmin()
  // Идентификатор категории
  const id = field(formData, "id")
  // Должен быть UUID
  if (!z.string().uuid().safeParse(id).success) return redirectAdminAction(withReturnQuery("/admin/categories", "error=invalid-id", formData))
  const targetCategoryId = field(formData, "targetCategoryId")

  let deletedImageUrl: string | null = null
  try {
    const outcome = await prisma.$transaction(async (tx) => {
      const category = await tx.category.findUnique({ where: { id }, select: { id: true, imageUrl: true } })
      if (!category) return "invalid-id" as const
      const productCount = await tx.product.count({ where: { categoryId: id } })
      if (productCount > 0) {
        if (!z.string().uuid().safeParse(targetCategoryId).success || targetCategoryId === id) return "category-target" as const
        const targetCategory = await tx.category.findUnique({ where: { id: targetCategoryId }, select: { id: true } })
        if (!targetCategory) return "category-target" as const
        await tx.product.updateMany({ where: { categoryId: id }, data: { categoryId: targetCategory.id } })
      }
      await tx.category.delete({ where: { id } })
      deletedImageUrl = category.imageUrl
      return "deleted" as const
    })
    if (outcome !== "deleted") return redirectAdminAction(withReturnQuery("/admin/categories", `error=${outcome}`, formData))
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (error.code === "P2025") return redirectAdminAction(withReturnQuery("/admin/categories", "error=invalid-id", formData))
      if (error.code === "P2003") return redirectAdminAction(withReturnQuery("/admin/categories", "error=category-not-empty", formData))
    }
    throw error
  }
  if (deletedImageUrl) {
    try { await deleteUnusedUpload(deletedImageUrl) } catch { /* Очистка файла не критична */ }
  }
  // Обновляем витрину
  refreshStorefront()
  // Возвращаем в список
  return redirectAdminAction(withReturnQuery("/admin/categories", "deleted=1", formData))
}

// Сохранение URL-пути панели управления
export async function updateAdminPathAction(formData: FormData) {
  // Только для администратора
  await requireAdmin()
  const currentAdminPath = await getAdminPath()
  // Нормализуем и проверяем путь из формы
  const adminPath = normalizeAdminPath(field(formData, "adminPath"))
  if (!adminPath) return redirectAdminAction(`${currentAdminPath}/settings?error=admin-path`)

  // Не занимаем адрес уже созданной информационной страницы
  if (adminPath !== "/admin") {
    const conflictingPage = await prisma.infoPage.findUnique({
      where: { slug: adminPath.slice(1) },
      select: { id: true },
    })
    if (conflictingPage) return redirectAdminAction(`${currentAdminPath}/settings?error=admin-path-conflict`)
  }

  // Настройка хранится отдельно от пользовательских данных и не меняет каталог
  await prisma.storeSettings.upsert({
    where: { id: "default" },
    create: { id: "default", adminPath },
    update: { adminPath },
  })
  invalidateAdminPathCache(adminPath)
  await logAppEvent({ level: "INFO", category: "admin", event: "admin.path_updated", message: "Administrator URL path was updated.", route: "admin.settings" })
  revalidatePath("/admin", "layout")
  nextRedirect(`${adminPath}/settings?saved=1&_notice=${Date.now().toString(36)}`)
}

// Сохранение основных настроек магазина и оформления
export async function updateStoreSettingsAction(formData: FormData) {
  // Только для администратора
  await requireAdmin()
  const adminPath = await getAdminPath()
  const name = field(formData, "name")
  const brandSubtitle = field(formData, "brandSubtitle")
  const tagline = field(formData, "tagline")
  const logoUrl = field(formData, "logoUrl")
  const faviconUrl = field(formData, "faviconUrl")
  const aboutTitle = field(formData, "aboutTitle")
  const aboutText = field(formData, "aboutText")
  const phone = field(formData, "phone")
  const instagramUrl = field(formData, "instagramUrl")
  const vkUrl = field(formData, "vkUrl")
  const whatsappUrl = field(formData, "whatsappUrl")
  const youtubeUrl = field(formData, "youtubeUrl")
  const telegramUrl = field(formData, "telegramUrl")
  const email = field(formData, "email")
  const footerNote = field(formData, "footerNote")
  const timeZone = field(formData, "timeZone")
  const mobileMenuLinksInput = field(formData, "mobileMenuLinks") || "[]"
  let mobileMenuLinks: string
  try {
    const parsedLinks = z.array(z.object({
      id: z.string().trim().min(1).max(80),
      label: z.string().trim().min(1).max(40),
      href: z.string().trim().min(1).max(2048),
      iconSvg: z.string().max(CONTACT_WIDGET_SVG_MAX_BYTES).optional(),
    }).strict()).max(8).parse(JSON.parse(mobileMenuLinksInput))
    const links = parsedLinks.map((link) => {
      const source = link.iconSvg?.trim() ?? ""
      const iconSvg = source ? sanitizeContactWidgetSvg(source) : ""
      if (source && !iconSvg) throw new Error("invalid mobile menu SVG")
      return { ...link, iconSvg }
    })
    const ids = new Set(links.map((link) => link.id))
    if (ids.size !== links.length || links.some((link) => !isSafeStoreHref(link.href))) throw new Error("invalid mobile menu link")
    mobileMenuLinks = JSON.stringify(links)
  } catch {
    return redirectAdminAction(`${adminPath}/settings?error=check-fields`)
  }
  // Проверка длины текстовых полей
  const validText = name.length >= 2 && name.length <= 100 && brandSubtitle.length <= 80 && tagline.length <= 180 && aboutTitle.length <= 180 && aboutText.length <= 2000 && phone.length <= 32
  // Ссылки на соцсети должны быть https или пустыми
  const validUrls = [instagramUrl, vkUrl, telegramUrl, whatsappUrl, youtubeUrl].every((value) => !value || (() => { try { return new URL(value).protocol === "https:" } catch { return false } })())
  // Проверка email и текста футера
  const validContacts = email.length <= 254 && (!email || z.string().email().safeParse(email).success) && footerNote.length <= 240
  // Проверка часового пояса
  let validTimeZone = false
  try { new Intl.DateTimeFormat("en-US", { timeZone }).format(new Date()); validTimeZone = true } catch { validTimeZone = false }
  if (!validText || !validUrls || !validContacts || !validTimeZone || !localImage(logoUrl) || !localImage(faviconUrl)) return redirectAdminAction(`${adminPath}/settings?error=check-fields`)

  // Читаем прежний бренд, чтобы синхронно обновить подписи в теме и тексты витрины
  const currentSettings = await prisma.storeSettings.findUnique({ where: { id: "default" }, select: { name: true, logoUrl: true, faviconUrl: true } })
  const previousName = currentSettings?.name || "NAMI"
  const updateBrandCopy = (value: string) => replaceBrandName(value, previousName, name)
  // Контакты и данные магазина; пустые соцсети сохраняем как null
  const storeSettingsData = {
    name,
    brandSubtitle: updateBrandCopy(brandSubtitle),
    tagline: updateBrandCopy(tagline),
    logoUrl: logoUrl || null,
    faviconUrl: faviconUrl || null,
    aboutTitle: updateBrandCopy(aboutTitle),
    aboutText: updateBrandCopy(aboutText),
    phone,
    instagramUrl: instagramUrl || null,
    vkUrl: vkUrl || null,
    telegramUrl: telegramUrl || null,
    whatsappUrl: whatsappUrl || null,
    youtubeUrl: youtubeUrl || null,
    email,
    footerNote: updateBrandCopy(footerNote),
    mobileMenuLinks,
    acceptingOrders: formData.get("acceptingOrders") === "on",
    timeZone,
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
  if (currentSettings?.faviconUrl && currentSettings.faviconUrl !== (faviconUrl || null)) {
    try {
      await deleteUnusedUpload(currentSettings.faviconUrl)
    } catch (error) {
      await logAppEvent({ level: "WARN", category: "admin", event: "store.old_favicon_cleanup_failed", message: "The previous favicon file could not be removed after a settings update.", route: "admin.settings", metadata: { errorType: error instanceof Error ? error.name : "UnknownError" } })
    }
  }
  if (currentSettings?.logoUrl && currentSettings.logoUrl !== (logoUrl || null)) {
    try {
      await deleteUnusedUpload(currentSettings.logoUrl)
    } catch (error) {
      await logAppEvent({ level: "WARN", category: "admin", event: "store.old_logo_cleanup_failed", message: "The previous logo file could not be removed after a settings update.", route: "admin.settings", metadata: { errorType: error instanceof Error ? error.name : "UnknownError" } })
    }
  }
  // Записываем событие
  await logAppEvent({ level: "INFO", category: "admin", event: "store.brand_updated", message: "Store brand and public settings were updated.", route: "admin.settings" })
  // Обновляем витрину
  refreshStorefront()
  revalidatePath(`${adminPath}/settings`)
  return redirectAdminAction(`${adminPath}/settings?saved=1`)
}

// Сохраняет оформление и плавающую кнопку отдельно от рабочих настроек магазина.
export async function updateThemeSettingsAction(formData: FormData) {
  await requireAdmin()
  const adminPath = await getAdminPath()
  const primaryColor = field(formData, "primaryColor")
  const secondaryColor = field(formData, "secondaryColor")
  const accentColor = field(formData, "accentColor")
  const darkPrimaryColor = field(formData, "darkPrimaryColor")
  const darkSecondaryColor = field(formData, "darkSecondaryColor")
  const darkAccentColor = field(formData, "darkAccentColor")
  const lightPrimaryForegroundColor = field(formData, "lightPrimaryForegroundColor")
  const lightSecondaryForegroundColor = field(formData, "lightSecondaryForegroundColor")
  const lightAccentForegroundColor = field(formData, "lightAccentForegroundColor")
  const darkPrimaryForegroundColor = field(formData, "darkPrimaryForegroundColor")
  const darkSecondaryForegroundColor = field(formData, "darkSecondaryForegroundColor")
  const darkAccentForegroundColor = field(formData, "darkAccentForegroundColor")
  const lightCardColor = field(formData, "lightCardColor")
  const lightTextColor = field(formData, "lightTextColor")
  const darkCardColor = field(formData, "darkCardColor")
  const darkTextColor = field(formData, "darkTextColor")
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
  const footerTextColorLight = field(formData, "footerTextColorLight")
  const footerTextColorDark = field(formData, "footerTextColorDark")
  const linkHoverColorLight = field(formData, "linkHoverColorLight")
  const linkHoverColorDark = field(formData, "linkHoverColorDark")
  const defaultTheme = field(formData, "defaultTheme")
  const themeToggleEnabled = formData.get("themeToggleEnabled") === "on"
  const contactWidgetEnabled = formData.get("contactWidgetEnabled") === "on"
  const contactWidgetUrl = field(formData, "contactWidgetUrl")
  const contactWidgetIcon = field(formData, "contactWidgetIcon")
  const contactWidgetLabel = field(formData, "contactWidgetLabel")
  const contactWidgetSvgFile = formData.get("contactWidgetSvgFile")
  const contactWidgetCustomSvgColor = field(formData, "contactWidgetCustomSvgColor")
  const contactWidgetColorMode = field(formData, "contactWidgetColorMode")
  const contactWidgetCustomSvgSize = Number(field(formData, "contactWidgetCustomSvgSize"))
  const contactWidgetCustomSvgOffsetX = Number(field(formData, "contactWidgetCustomSvgOffsetX"))
  const contactWidgetCustomSvgOffsetY = Number(field(formData, "contactWidgetCustomSvgOffsetY"))

  if (contactWidgetSvgFile !== null && !(contactWidgetSvgFile instanceof File)) return redirectAdminAction(`${adminPath}/theme?error=contact-widget-svg`)
  if (contactWidgetSvgFile instanceof File && contactWidgetSvgFile.size > 0 && (contactWidgetSvgFile.size > CONTACT_WIDGET_SVG_MAX_BYTES || (contactWidgetSvgFile.type !== "image/svg+xml" && !contactWidgetSvgFile.name.toLowerCase().endsWith(".svg")))) return redirectAdminAction(`${adminPath}/theme?error=contact-widget-svg`)

  const validColors = [primaryColor, secondaryColor, accentColor, darkPrimaryColor, darkSecondaryColor, darkAccentColor, lightCardColor, lightTextColor, darkCardColor, darkTextColor, lightBackgroundColor, lightBackgroundColor2, darkBackgroundColor, darkBackgroundColor2].every((color) => hexColorSchema.safeParse(color).success)
  const validForegroundColors = [lightPrimaryForegroundColor, lightSecondaryForegroundColor, lightAccentForegroundColor, darkPrimaryForegroundColor, darkSecondaryForegroundColor, darkAccentForegroundColor].every((color) => !color || hexColorSchema.safeParse(color).success)
  const validFooterColors = [footerColorLight, footerColorDark].every((color) => !color || hexColorSchema.safeParse(color).success)
  const validFooterTextColors = [footerTextColorLight, footerTextColorDark].every((color) => !color || hexColorSchema.safeParse(color).success)
  const validLinkHoverColors = [linkHoverColorLight, linkHoverColorDark].every((color) => !color || hexColorSchema.safeParse(color).success)
  const validBackgrounds = ["DEFAULT", "SOLID", "GRADIENT"].includes(lightBackgroundMode) && ["DEFAULT", "SOLID", "GRADIENT"].includes(darkBackgroundMode) && [lightBackgroundAngle, darkBackgroundAngle].every((angle) => Number.isInteger(angle) && angle >= 0 && angle <= 360)
  const validDefaultTheme = ["light", "dark", "system"].includes(defaultTheme)
  const validContactWidgetUrl = contactWidgetUrl.length <= 2048 && (!contactWidgetUrl || (() => { try { const url = new URL(contactWidgetUrl); return url.protocol === "https:" || url.protocol === "http:" } catch { return false } })()) && (!contactWidgetEnabled || Boolean(contactWidgetUrl))
  const validContactWidgetIcon = isContactWidgetIcon(contactWidgetIcon)
  const validContactWidgetColorMode = ["CUSTOM", "PRIMARY_FOREGROUND"].includes(contactWidgetColorMode)
  const validContactWidgetLabel = contactWidgetLabel.length <= 60
  const maxSvgOffset = Number.isInteger(contactWidgetCustomSvgSize) && contactWidgetCustomSvgSize >= 12 && contactWidgetCustomSvgSize <= 40 ? Math.max(0, Math.floor(56 / (2 * Math.SQRT2) - contactWidgetCustomSvgSize / 2)) : -1
  const validSvgAppearance = /^#[0-9a-f]{6}$/i.test(contactWidgetCustomSvgColor) && Number.isInteger(contactWidgetCustomSvgSize) && contactWidgetCustomSvgSize >= 12 && contactWidgetCustomSvgSize <= 40 && Number.isInteger(contactWidgetCustomSvgOffsetX) && Number.isInteger(contactWidgetCustomSvgOffsetY) && Math.abs(contactWidgetCustomSvgOffsetX) <= maxSvgOffset && Math.abs(contactWidgetCustomSvgOffsetY) <= maxSvgOffset

  if (!validColors || !validForegroundColors || !validFooterColors || !validFooterTextColors || !validLinkHoverColors || !validBackgrounds || !validDefaultTheme || !validContactWidgetColorMode) return redirectAdminAction(`${adminPath}/theme?error=check-fields`)
  if (!validSvgAppearance) return redirectAdminAction(`${adminPath}/theme?error=contact-widget-appearance`)
  if (!validContactWidgetUrl || !validContactWidgetIcon || !validContactWidgetLabel) return redirectAdminAction(`${adminPath}/theme?error=check-fields`)

  const currentSettings = await prisma.storeSettings.findUnique({ where: { id: "default" }, select: { contactWidgetCustomSvg: true } })
  let contactWidgetCustomSvg = formData.get("clearContactWidgetCustomSvg") === "on" ? null : currentSettings?.contactWidgetCustomSvg ?? null
  if (contactWidgetSvgFile instanceof File && contactWidgetSvgFile.size > 0) {
    const sanitizedSvg = sanitizeContactWidgetSvg(await contactWidgetSvgFile.text())
    if (!sanitizedSvg) return redirectAdminAction(`${adminPath}/theme?error=contact-widget-svg`)
    contactWidgetCustomSvg = sanitizedSvg
  }

  const themeSettings = {
    primaryColor,
    secondaryColor,
    accentColor,
    darkPrimaryColor,
    darkSecondaryColor,
    darkAccentColor,
    lightPrimaryForegroundColor,
    lightSecondaryForegroundColor,
    lightAccentForegroundColor,
    darkPrimaryForegroundColor,
    darkSecondaryForegroundColor,
    darkAccentForegroundColor,
    lightCardColor,
    lightTextColor,
    darkCardColor,
    darkTextColor,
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
    footerTextColorLight,
    footerTextColorDark,
    linkHoverColorLight,
    linkHoverColorDark,
    defaultTheme,
    themeToggleEnabled,
    contactWidgetEnabled,
    contactWidgetUrl,
    contactWidgetIcon,
    contactWidgetCustomSvg,
    contactWidgetCustomSvgColor,
    contactWidgetColorMode,
    contactWidgetCustomSvgSize,
    contactWidgetCustomSvgOffsetX,
    contactWidgetCustomSvgOffsetY,
    contactWidgetLabel,
  }
  await prisma.storeSettings.upsert({
    where: { id: "default" },
    create: { id: "default", ...themeSettings },
    update: themeSettings,
  })

  await logAppEvent({ level: "INFO", category: "admin", event: "store.theme_updated", message: "Store theme settings were updated.", route: "admin.theme" })
  refreshStorefront()
  revalidatePath(`${adminPath}/theme`)
  return redirectAdminAction(`${adminPath}/theme?saved=1`)
}

// Сохраняет выбранные цвета для повторного применения в настройках темы.
export async function saveBrandPaletteAction(
  _previousState: { status: "idle" | "success" | "error"; message: string },
  formData: FormData,
): Promise<{ status: "idle" | "success" | "error"; message: string }> {
  await requireAdmin()
  const adminPath = await getAdminPath()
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

  revalidatePath(`${adminPath}/theme`)
  return { status: "success", message: "Палитра сохранена. Вы можете продолжить экспериментировать." }
}

// Какие страницы показывать в футере
export async function updateFooterVisibilityAction(formData: FormData) {
  // Только для администратора
  await requireAdmin()
  const adminPath = await getAdminPath()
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
  revalidatePath(`${adminPath}/settings`)
  return redirectAdminAction(`${adminPath}/settings?saved=1`)
}

// Настройки оплаты переводом
export async function updatePaymentSettingsAction(formData: FormData) {
  // Только для администратора
  await requireAdmin()
  const adminPath = await getAdminPath()
  // Читаем поля формы
  const bankName = field(formData, "bankName")
  const recipientName = field(formData, "recipientName")
  const transferDetails = field(formData, "transferDetails")
  const instructions = field(formData, "instructions")
  const showInstructions = formData.getAll("showInstructions").includes("true")
  const qrCodeImage = field(formData, "qrCodeImage")
  // Проверяем длины и безопасность картинки QR
  if (bankName.length > 100 || recipientName.length > 140 || transferDetails.length > 180 || instructions.length > 500 || !localImage(qrCodeImage)) return redirectAdminAction(`${adminPath}/settings?error=payment`)
  const previousPayment = await prisma.paymentSettings.findUnique({ where: { id: "default" }, select: { qrCodeImage: true } })
  // Создаём или обновляем настройки оплаты
  await prisma.paymentSettings.upsert({
    where: { id: "default" },
    create: { id: "default", bankName, recipientName, transferDetails, instructions, showInstructions, qrCodeImage: qrCodeImage || null },
    update: { bankName, recipientName, transferDetails, instructions, showInstructions, qrCodeImage: qrCodeImage || null },
  })
  if (previousPayment?.qrCodeImage && previousPayment.qrCodeImage !== (qrCodeImage || null)) {
    try { await deleteUnusedUpload(previousPayment.qrCodeImage) } catch { /* Очистка файла не критична */ }
  }
  // Обновляем витрину
  refreshStorefront()
  revalidatePath(`${adminPath}/settings`)
  return redirectAdminAction(`${adminPath}/settings?saved=1`)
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
  const adminPath = await getAdminPath()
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
    return redirectAdminAction(`${adminPath}/settings?error=hours`)
  }
  // Сохраняем все 7 дней одной транзакцией
  await prisma.$transaction(days.map((day) => prisma.workingHours.upsert({
    where: { weekday: day.weekday },
    create: { weekday: day.weekday, isClosed: day.isClosed, intervals: day.intervals as Prisma.InputJsonValue },
    update: { isClosed: day.isClosed, intervals: day.intervals as Prisma.InputJsonValue },
  })))
  // Обновляем витрину
  refreshStorefront()
  revalidatePath(`${adminPath}/settings`)
  return redirectAdminAction(`${adminPath}/settings?saved=1`)
}

// Настройки интеграций: Telegram и Яндекс
export async function saveOrderTemplateAction(formData: FormData) {
  await requireAdmin()
  const adminPath = await getAdminPath()
  const template = rawField(formData, "telegramOrderTemplate")
  const unknownVariables = getUnknownTelegramTemplateVariables(template)
  if (!template.trim() || template.length > TELEGRAM_TEMPLATE_MAX_LENGTH || unknownVariables.length) {
    return redirectAdminAction(`${adminPath}/plugins/telegram?tab=template&error=telegram-template`)
  }
  await prisma.integrationSettings.upsert({
    where: { id: "default" }, create: { id: "default", telegramOrderTemplate: template }, update: { telegramOrderTemplate: template },
  })
  revalidatePath(`${adminPath}/plugins/telegram`)
  return redirectAdminAction(`${adminPath}/plugins/telegram?tab=template&saved=1`)
}

export async function updateIntegrationSettingsAction(formData: FormData) {
  const { readWorkerPool, saveWorkerPool } = await import("@/lib/telegram-worker-pool")
  // Только для администратора
  await requireAdmin()
  const adminPath = await getAdminPath()
  const current = await prisma.integrationSettings.findUnique({ where: { id: "default" } })
  // Токен бота
  const telegramBotToken = field(formData, "telegramBotToken")
  // Идентификатор чата
  const telegramChatId = field(formData, "telegramChatId")
  // Транспорт и параметры Cloudflare Worker
  const telegramTransport = field(formData, "telegramTransport") || current?.telegramTransport || "DIRECT"
  const useWorker = telegramTransport === "CLOUDFLARE_WORKER"
  let pool = readWorkerPool(current?.telegramWorkersJson, current?.telegramWorkerUrl, current?.telegramWorkerSecretEncrypted)
  let telegramWorkersJson = current?.telegramWorkersJson ?? null
  if (useWorker && formData.has("telegramWorkers")) {
    try {
      pool = saveWorkerPool(rawField(formData, "telegramWorkers"), pool, encryptIntegrationSecret)
      telegramWorkersJson = JSON.stringify(pool)
    } catch (error) {
      if (error instanceof Error && error.message.includes("AUTH_SECRET")) {
        return redirectAdminAction(`${adminPath}/plugins/telegram?tab=telegram&error=auth-secret`)
      }
      return redirectAdminAction(`${adminPath}/plugins/telegram?tab=telegram&error=telegram-worker`)
    }
  }
  // Шаблон сообщения (пробелы и переносы сохраняем)
  const telegramOrderTemplate = formData.has("telegramOrderTemplate") ? rawField(formData, "telegramOrderTemplate") : undefined
  // Ключ Яндекса
  const yandexGeocoderApiKey = field(formData, "yandexGeocoderApiKey")
  // Флажок очистки сохранённого ключа Яндекса
  const clearYandexGeocoderApiKey = formData.get("clearYandexGeocoderApiKey") === "on"

  // Токен бота: цифры, двоеточие, длинная строка
  const validTelegramToken = !telegramBotToken || /^\d+:[A-Za-z0-9_-]{20,}$/.test(telegramBotToken)
  // Chat ID: число или @имя канала
  const validChatId = !telegramChatId || /^-?\d{3,30}$/.test(telegramChatId) || /^@[A-Za-z0-9_]{5,32}$/.test(telegramChatId)
  const validTelegramTransport = telegramTransport === "DIRECT" || telegramTransport === "CLOUDFLARE_WORKER"
  // Шаблон не пустой и не длиннее лимита
  const unknownTemplateVariables = telegramOrderTemplate === undefined ? [] : getUnknownTelegramTemplateVariables(telegramOrderTemplate)
  const validTelegramTemplate = telegramOrderTemplate === undefined ||
    (Boolean(telegramOrderTemplate.trim()) && telegramOrderTemplate.length <= TELEGRAM_TEMPLATE_MAX_LENGTH && unknownTemplateVariables.length === 0)
  // Ключ Яндекса: допустимые символы и длина
  const validYandexKey = !yandexGeocoderApiKey || /^[A-Za-z0-9_-]{8,256}$/.test(yandexGeocoderApiKey)
  // Неверные значения интеграций
  if (!validTelegramToken || !validChatId || !validYandexKey) return redirectAdminAction(`${adminPath}/plugins/telegram?tab=telegram&error=integration`)
  if (!validTelegramTransport || (useWorker && !pool.workers.some(w => w.enabled && w.secretEncrypted))) {
    return redirectAdminAction(`${adminPath}/plugins/telegram?tab=telegram&error=telegram-worker`)
  }
  // Неверный шаблон
  if (!validTelegramTemplate) return redirectAdminAction(`${adminPath}/plugins/telegram?tab=telegram&error=telegram-template`)
  // Для шифрования секретов нужен AUTH_SECRET длиной от 32 символов
  if ((telegramBotToken || yandexGeocoderApiKey) && (!process.env.AUTH_SECRET || process.env.AUTH_SECRET.trim().length < 32)) {
    return redirectAdminAction(`${adminPath}/plugins/telegram?tab=telegram&error=auth-secret`)
  }

  // Текущие сохранённые настройки уже загружены выше
  const hasStoredTelegramToken = current?.telegramBotTokenEncrypted !== null && current?.telegramBotTokenEncrypted !== undefined
  const hasEnvTelegramToken = Boolean(process.env.TELEGRAM_BOT_TOKEN?.trim())
  const hasStoredTelegramChatId = current?.telegramChatId !== null && current?.telegramChatId !== undefined
  const hasEnvTelegramChatId = Boolean(process.env.TELEGRAM_CHAT_ID?.trim())
  const telegramChatIdValue = telegramChatId || (hasStoredTelegramChatId || hasEnvTelegramChatId ? "" : null)
  let telegramBotTokenEncrypted = current?.telegramBotTokenEncrypted ?? null
  let yandexGeocoderKeyEncrypted = current?.yandexGeocoderKeyEncrypted ?? null
  try {
    if (telegramBotToken) telegramBotTokenEncrypted = encryptIntegrationSecret(telegramBotToken)
    else if (hasStoredTelegramToken || hasEnvTelegramToken) telegramBotTokenEncrypted = encryptIntegrationSecret("")
    else telegramBotTokenEncrypted = null
    // Очистка или шифрование ключа Яндекса
    if (clearYandexGeocoderApiKey) yandexGeocoderKeyEncrypted = null
    else if (yandexGeocoderApiKey) yandexGeocoderKeyEncrypted = encryptIntegrationSecret(yandexGeocoderApiKey)
  } catch {
  // Не удалось зашифровать — проблема с секретом
  return redirectAdminAction(`${adminPath}/plugins/telegram?tab=telegram&error=auth-secret`)
  }

  // Сохраняем настройки (секреты только в зашифрованном виде)

  await prisma.integrationSettings.upsert({
    where: { id: "default" },
    create: {
      id: "default",
      telegramBotTokenEncrypted,
      // Пустой ID отключает значение из переменной окружения
      telegramChatId: telegramChatIdValue,
      telegramTransport,
      telegramWorkersJson,
      telegramOrderTemplate,
      yandexGeocoderKeyEncrypted,
    },
    update: {
      telegramBotTokenEncrypted,
      // Пустой ID отключает значение из переменной окружения
      telegramChatId: telegramChatIdValue,
      telegramTransport,
      telegramWorkersJson,
      telegramOrderTemplate,
      yandexGeocoderKeyEncrypted,
    },
  })
  // Записываем событие (значения секретов в журнал не попадают)
  await logAppEvent({ level: "INFO", category: "admin", event: "integrations.settings_updated", message: "Telegram plugin settings were updated; secret values are not stored in logs.", route: "admin.plugins.telegram", metadata: { yandexKeyChanged: Boolean(yandexGeocoderApiKey || clearYandexGeocoderApiKey), telegramTokenChanged: Boolean(telegramBotToken || hasStoredTelegramToken || hasEnvTelegramToken), telegramTransport } })
  // Обновляем витрину
  refreshStorefront()
  revalidatePath(`${adminPath}/plugins/telegram`)
  return redirectAdminAction(`${adminPath}/plugins/telegram?tab=telegram&saved=1`)
}

// Создание и редактирование баннера главной страницы
export async function saveBannerAction(formData: FormData) {
  await requireAdmin()
  const adminPath = await getAdminPath()
  const id = field(formData, "id")
  const imageUrl = field(formData, "imageUrl")
  const tabletImageUrl = field(formData, "tabletImageUrl")
  const mobileImageUrl = field(formData, "mobileImageUrl")
  const overlayColor = field(formData, "overlayColor")
  const theme = field(formData, "theme") || "BOTH"
  const overlayOpacity = Number(field(formData, "overlayOpacity"))
  const sortOrder = Number(field(formData, "sortOrder") || "0")
  const isActive = formData.get("isActive") === "on"
  let ctaSettings: string

  try {
    const parsed = z.object({
      buttons: z.array(z.object({
        id: z.string().trim().min(1).max(80),
        label: z.string().trim().min(1).max(48),
        href: z.string().trim().min(1).max(2048),
        backgroundColor: hexColorSchema,
        textColor: hexColorSchema,
      }).strict()).max(6),
      verticalPosition: z.enum(["top", "center", "bottom"]),
      horizontalAlignment: z.enum(["left", "center", "right"]),
      direction: z.enum(["row", "column"]),
      gap: z.number().int().min(0).max(32),
    }).strict().parse(JSON.parse(field(formData, "ctaSettings")))
    const ids = new Set(parsed.buttons.map((button) => button.id))
    if (ids.size !== parsed.buttons.length || parsed.buttons.some((button) => !isSafeStoreHref(button.href))) throw new Error("invalid banner CTA")
    ctaSettings = JSON.stringify(parsed)
  } catch {
    return redirectAdminAction(`${adminPath}/homepage?error=banner`)
  }

  if (
    !imageUrl || !localImage(imageUrl) ||
    !localImage(tabletImageUrl) || !localImage(mobileImageUrl) ||
    !hexColorSchema.safeParse(overlayColor).success ||
    !["LIGHT", "DARK", "BOTH"].includes(theme) ||
    !Number.isInteger(overlayOpacity) || overlayOpacity < 0 || overlayOpacity > 100 ||
    !Number.isInteger(sortOrder) || sortOrder < 0 || sortOrder > 10000
  ) return redirectAdminAction(`${adminPath}/homepage?error=banner`)

  const data = {
    title: "Баннер",
    description: "",
    buttonText: "",
    href: "/catalog",
    ctaSettings,
    imageUrl,
    tabletImageUrl: tabletImageUrl || null,
    mobileImageUrl: mobileImageUrl || null,
    overlayColor,
    overlayOpacity,
    theme,
    imageAlt: "Баннер",
    sortOrder,
    isActive,
  }

  if (id) {
    if (!z.string().uuid().safeParse(id).success) return redirectAdminAction(`${adminPath}/homepage?error=banner`)
    const previousBanner = await prisma.banner.findUnique({ where: { id }, select: { imageUrl: true, tabletImageUrl: true, mobileImageUrl: true } })
    await prisma.banner.update({ where: { id }, data })
    const nextUrls = new Set([data.imageUrl, data.tabletImageUrl, data.mobileImageUrl].filter(Boolean))
    for (const oldUrl of [previousBanner?.imageUrl, previousBanner?.tabletImageUrl, previousBanner?.mobileImageUrl]) {
      if (oldUrl && !nextUrls.has(oldUrl)) {
        try { await deleteUnusedUpload(oldUrl) } catch { /* Очистка файла не критична */ }
      }
    }
  } else {
    await prisma.banner.create({ data })
  }

  refreshStorefront()
  revalidatePath(`${adminPath}/homepage`)
  return redirectAdminAction(`${adminPath}/homepage?saved=1`)
}

// Удаление баннера
export async function deleteBannerAction(formData: FormData) {
  // Только для администратора
  await requireAdmin()
  // Идентификатор баннера
  const id = field(formData, "id")
  // Должен быть UUID
  if (!z.string().uuid().safeParse(id).success) return redirectAdminAction("/admin/homepage?error=invalid-id")
  const banner = await prisma.banner.findUnique({ where: { id }, select: { imageUrl: true, tabletImageUrl: true, mobileImageUrl: true } })
  // Удаляем баннер
  await prisma.banner.delete({ where: { id } })
  for (const oldUrl of [banner?.imageUrl, banner?.tabletImageUrl, banner?.mobileImageUrl]) {
    if (oldUrl) {
      try { await deleteUnusedUpload(oldUrl) } catch { /* Очистка файла не критична */ }
    }
  }
  // Обновляем витрину
  refreshStorefront()
  // Возвращаем на страницу главной
  return redirectAdminAction("/admin/homepage?deleted=1")
}

// Порядок и видимость секций главной страницы
export async function saveHomeSectionsAction(formData: FormData) {
  // Только для администратора
  await requireAdmin()
  // Проверенный список секций
  let sections: Array<{ key: string; label: string; isActive: boolean; sortOrder: number; spacingBefore: number; spacingAfter: number }>
  // Разбираем JSON из формы
  try {
    // Схема: от 1 до 12 секций с корректными полями и отступами
    const parsed = z.array(z.object({
      key: z.string().min(1).max(40),
      label: z.string().trim().min(1).max(80),
      isActive: z.boolean(),
      sortOrder: z.number().int().min(0).max(100),
      spacingBefore: z.number().int().min(0).max(160),
      spacingAfter: z.number().int().min(0).max(160),
    })).min(1).max(12).parse(JSON.parse(field(formData, "sections")))
    // Разрешённые ключи секций
    const allowedKeys = new Set(["categories", "popular", "new", "promotions", "about"])
    // Ключи не должны повторяться и должны быть из списка разрешённых
    if (new Set(parsed.map((section) => section.key)).size !== parsed.length || parsed.some((section) => !allowedKeys.has(section.key))) throw new Error("invalid-sections")
    // Принимаем список
    sections = parsed
  } catch {
    // Неверные данные секций
    return redirectAdminAction("/admin/homepage?error=sections")
  }
  // Сохраняем все секции одной транзакцией
  await prisma.$transaction(sections.map((section) => prisma.homeSection.upsert({
    where: { key: section.key },
    create: section,
    update: { label: section.label, isActive: section.isActive, sortOrder: section.sortOrder, spacingBefore: section.spacingBefore, spacingAfter: section.spacingAfter },
  })))
  // Обновляем витрину
  refreshStorefront()
  // Возвращаем на страницу главной
  return redirectAdminAction("/admin/homepage?saved=1")
}

// Сохранение CSS-сетки категорий на главной странице
export async function saveCategoryDisplaySettingsAction(formData: FormData) {
  await requireAdmin()
  const adminPath = await getAdminPath()
  const displayMode = z.enum(["horizontal", "vertical"]).safeParse(field(formData, "homeCategoryDisplayMode"))
  const gridTemplateRows = z.string().trim().min(1).max(160).safeParse(field(formData, "homeCategoryGridTemplateRows"))
  const gridAutoColumns = z.string().trim().min(1).max(160).safeParse(field(formData, "homeCategoryGridAutoColumns"))
  const shape = z.enum(["rectangle", "square"]).safeParse(field(formData, "homeCategoryShape"))
  const showText = z.enum(["true", "false"]).safeParse(field(formData, "homeCategoryShowText"))
  const showArrow = z.enum(["true", "false"]).safeParse(field(formData, "homeCategoryShowArrow"))
  const hoverAnimation = z.enum(["true", "false"]).safeParse(field(formData, "homeCategoryHoverAnimation"))
  if (
    !displayMode.success ||
    !gridTemplateRows.success ||
    !gridAutoColumns.success ||
    !isSafeGridCssValue(gridTemplateRows.data) ||
    !isSafeGridCssValue(gridAutoColumns.data) ||
    !shape.success ||
    !showText.success ||
    !showArrow.success ||
    !hoverAnimation.success
  ) {
    return redirectAdminAction(`${adminPath}/categories?error=check-fields`)
  }

  const homeCategoryDisplayMode = displayMode.data
  const homeCategoryGridTemplateRows = gridTemplateRows.data
  const homeCategoryGridAutoColumns = gridAutoColumns.data
  const homeCategoryShape = shape.data
  const homeCategoryShowText = showText.data === "true"
  const homeCategoryShowArrow = showArrow.data === "true"
  const homeCategoryHoverAnimation = hoverAnimation.data === "true"
  await prisma.storeSettings.upsert({
    where: { id: "default" },
    create: { id: "default", homeCategoryDisplayMode, homeCategoryGridTemplateRows, homeCategoryGridAutoColumns, homeCategoryShape, homeCategoryShowText, homeCategoryShowArrow, homeCategoryHoverAnimation },
    update: { homeCategoryDisplayMode, homeCategoryGridTemplateRows, homeCategoryGridAutoColumns, homeCategoryShape, homeCategoryShowText, homeCategoryShowArrow, homeCategoryHoverAnimation },
  })

  refreshStorefront()
  return redirectAdminAction(`${adminPath}/categories?saved=1`)
}

// Удаление заказа
export async function deleteOrderAction(formData: FormData) {
  // Только для администратора
  await requireAdmin()
  // Идентификатор заказа
  const id = field(formData, "id")
  // Должен быть UUID
  if (!z.string().uuid().safeParse(id).success) return redirectAdminAction("/admin/orders?error=invalid-id")
  // Удаляем заказ (позиции удалятся каскадом)
  await prisma.order.delete({ where: { id } })
  // Обновляем список заказов
  revalidatePath("/admin/orders")
  // Возвращаем в список
  return redirectAdminAction("/admin/orders?deleted=1")
}

// Повторная отправка заказа в Telegram
export async function retryTelegramAction(formData: FormData) {
  // Только для администратора
  await requireAdmin()
  // Идентификатор заказа
  const id = field(formData, "id")
  // Должен быть UUID
  if (!z.string().uuid().safeParse(id).success) return redirectAdminAction("/admin/orders?error=invalid-id")
  // Загружаем заказ вместе с позициями
  const order = await prisma.order.findUnique({ where: { id }, include: { items: { orderBy: { productName: "asc" } } } })
  // Если заказа нет — ошибка
  if (!order) return redirectAdminAction("/admin/orders?error=not-found")
  // Пробуем отправить
  try {
  // Повторная отправка также подчиняется переключателю плагина
  const notificationSent = await sendTelegramOrder(order)
  if (!notificationSent) throw new Error("Telegram is not configured")
  // Отмечаем успешную отправку
  await prisma.order.update({ where: { id }, data: { telegramSentAt: new Date(), telegramError: null } })

  } catch {
    // Сохраняем пометку об ошибке
    await prisma.order.update({ where: { id }, data: { telegramError: "Не удалось отправить уведомление в Telegram." } })
    // Показываем ошибку в списке
    return redirectAdminAction("/admin/orders?error=telegram")
  }
  // Обновляем список заказов
  revalidatePath("/admin/orders")
  // Возвращаем в список
  return redirectAdminAction("/admin/orders?saved=1")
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
  if (!admin) return redirectAdminAction("/admin/login")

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
    return redirectAdminAction("/admin/account?error=invalid-email")
  }
  // Пароли не совпадают
  if (passwordRequested && newPassword !== confirmPassword) {
    return redirectAdminAction("/admin/account?error=password-mismatch")
  }
  // Пароль слишком короткий (меньше 12 символов) или длиннее лимита bcrypt (72 байта)
  if (passwordRequested && ([...newPassword].length < 12 || Buffer.byteLength(newPassword, "utf8") > 72)) {
    return redirectAdminAction("/admin/account?error=weak-password")
  }
  // Менять нечего
  if (!emailChanged && !passwordRequested) {
    return redirectAdminAction("/admin/account?error=no-changes")
  }
  // Текущий пароль обязателен
  if (!currentPassword || currentPassword.length > 200) {
    return redirectAdminAction("/admin/account?error=current-password")
  }
  // Не более 5 попыток за 15 минут
  if (!consumeRateLimit(`admin-account-change:${admin.id}`, 5, 15 * 60_000).allowed) {
    return redirectAdminAction("/admin/account?error=rate-limit")
  }
  // Проверяем текущий пароль
  if (!(await compare(currentPassword, admin.passwordHash))) {
    return redirectAdminAction("/admin/account?error=current-password")
  }

  // Что именно обновляем (всегда увеличиваем sessionVersion, чтобы отозвать все активные JWT)
  const data: Prisma.AdminUpdateInput = { sessionVersion: { increment: 1 } }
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
      return redirectAdminAction("/admin/account?error=email-in-use")
    }
    // Остальные ошибки пробрасываем дальше
    throw error
  }

  // После смены данных выходим из аккаунта, чтобы войти заново
  await signOut({ redirectTo: `${await getAdminPath()}/login?accountUpdated=1` })
}

// Идентификаторы старых страниц из миграции и новых страниц из Prisma
const infoPageIdSchema = z.string().regex(/^[A-Za-z0-9_-]{1,64}$/)

// Схема формы информационной страницы
const infoPageSchema = z.object({
  // Идентификатор (пусто при создании)
  id: infoPageIdSchema.optional().or(z.literal("")),
  // Заголовок
  title: z.string().trim().min(2).max(120),
  // Адрес страницы (необязательный)
  slug: z.string().trim().max(80).optional().default(""),
  // HTML после форматирования может быть длиннее видимого текста
  content: z.string().max(120000),
  // Порядок показа
  sortOrder: z.coerce.number().int().min(0).max(10000),
})

// Сбрасывает кэш после изменения информационных страниц
function refreshInfoPages(adminPath: string) {
  // Сбрасываем данные витрины
  updateTag("nami-storefront")
  // Обновляем все страницы сайта
  revalidatePath("/", "layout")
  // Обновляем список страниц по настроенному адресу админки
  revalidatePath(`${adminPath}/pages`)
}

// Создание и редактирование информационной страницы
export async function saveInfoPageAction(formData: FormData) {
  // Только для администратора
  await requireAdmin()
  const adminPath = await getAdminPath()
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
  if (!parsed.success) return redirectAdminAction(`${adminPath}/pages?error=check-fields`)
  // Распаковываем проверенные данные
  const { id, title, content, sortOrder } = parsed.data
  const richContent = sanitizeInfoPageContent(content)
  if (getInfoPageTextLength(richContent) > 20000) return redirectAdminAction(`${adminPath}/pages?error=check-fields`)
  // Адрес: из поля slug или из заголовка
  const slug = slugify(parsed.data.slug || title) || "page"
  // Адреса, которые заняты системными страницами или панелью управления
  const reserved = ["catalog", "product", "favorites", "history", "checkout", "admin", "api", "uploads", ADMIN_NOT_FOUND_SLUG, adminPath.slice(1)]
  // Зарезервированный адрес использовать нельзя
  if (reserved.includes(slug)) return redirectAdminAction(`${adminPath}/pages?error=slug-reserved`)
  // Проверяем, что адрес не занят другой страницей
  const duplicate = await prisma.infoPage.findFirst({ where: { slug, ...(id ? { id: { not: id } } : {}) }, select: { id: true } })
  // Адрес занят
  if (duplicate) return redirectAdminAction(`${adminPath}/pages?error=slug-in-use`)
  // Данные для сохранения
  const data = { title, slug, content: richContent, sortOrder, isPublished: formData.get("isPublished") === "on", showInFooter: formData.get("showInFooter") === "on" }
  // Обновляем или создаём
  if (id) await prisma.infoPage.update({ where: { id }, data })
  else await prisma.infoPage.create({ data })
  // Записываем событие
  await logAppEvent({ level: "INFO", category: "admin", event: id ? "page.updated" : "page.created", message: "Information page was saved.", route: "admin.pages", metadata: { slug } })
  // Обновляем кэш
  refreshInfoPages(adminPath)
  // Возвращаем в список страниц по настроенному адресу админки
  revalidatePath(`${adminPath}/pages`)
  return redirectAdminAction(`${adminPath}/pages?saved=1`)
}

// Удаление информационной страницы
export async function deleteInfoPageAction(formData: FormData) {
  // Только для администратора
  await requireAdmin()
  const adminPath = await getAdminPath()
  // Идентификатор страницы
  const id = rawField(formData, "id")
  // Проверяем формат идентификатора страницы
  if (!infoPageIdSchema.safeParse(id).success) return redirectAdminAction(`${adminPath}/pages?error=invalid-id`)
  // Удаляем страницу; если её уже нет — не считаем ошибкой
  await prisma.infoPage.delete({ where: { id } }).catch(() => null)
  // Записываем событие
  await logAppEvent({ level: "INFO", category: "admin", event: "page.deleted", message: "Information page was deleted.", route: "admin.pages" })
  // Обновляем кэш
  refreshInfoPages(adminPath)
  // Возвращаем в список страниц по настроенному адресу админки
  return redirectAdminAction(`${adminPath}/pages?deleted=1`)
}
