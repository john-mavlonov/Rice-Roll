import { Prisma } from "@prisma/client"
import { revalidatePath, revalidateTag } from "next/cache"
import { NextResponse } from "next/server"
import { z } from "zod"
import { prisma } from "@/lib/db"
import { requireAdmin } from "@/lib/admin-auth"
import { consumeRateLimit, getClientAddress } from "@/lib/rate-limit"
import { deleteUnusedUpload } from "@/lib/media"
import { slugify } from "@/lib/slug"
import { productYmlImportFieldsSchema } from "@/lib/product-yml"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

const MAX_IMPORT_PAYLOAD_BYTES = 4_000_000
const uploadedImageUrl = z.string().regex(/^\/uploads\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.webp$/i)
const imageSchema = z.object({ url: uploadedImageUrl, alt: z.string().trim().min(1).max(180) }).strict()
const productSchema = productYmlImportFieldsSchema.extend({
  images: z.array(imageSchema).max(8, "У товара может быть не более 8 фотографий"),
})
const importSchema = z.object({ products: z.array(z.unknown()).min(1).max(500) }).strict()
const cleanupSchema = z.object({ uploadedUrls: z.array(uploadedImageUrl).max(500) }).strict()
type ImportProduct = z.infer<typeof productSchema>
type ImportIssue = { offerNumber: number; name: string; reasons: string[] }

async function requireAdminResponse() {
  try {
    await requireAdmin()
    return null
  } catch {
    return NextResponse.json({ error: "Требуется вход администратора." }, { status: 401 })
  }
}

async function readRequestText(request: Request) {
  const contentLength = Number(request.headers.get("content-length"))
  if (Number.isFinite(contentLength) && contentLength > MAX_IMPORT_PAYLOAD_BYTES) return null
  const body = await request.text()
  return Buffer.byteLength(body, "utf8") <= MAX_IMPORT_PAYLOAD_BYTES ? body : null
}

function safeJson(text: string) {
  try {
    return JSON.parse(text) as unknown
  } catch {
    return null
  }
}

function normalizeName(value: string) {
  return value.trim().normalize("NFKC").replace(/\s+/g, " ").toLocaleLowerCase("ru-RU")
}

function uploadedUrlsFromProducts(products: unknown[]) {
  const urls = new Set<string>()
  for (const value of products) {
    if (typeof value !== "object" || value === null || !("images" in value) || !Array.isArray(value.images)) continue
    for (const image of value.images) {
      if (typeof image !== "object" || image === null || !("url" in image) || typeof image.url !== "string") continue
      if (uploadedImageUrl.safeParse(image.url).success) urls.add(image.url)
    }
  }
  return [...urls]
}

function issueContext(value: unknown, index: number) {
  const record = typeof value === "object" && value !== null ? value as Record<string, unknown> : {}
  const offerNumber = typeof record.sourceOfferNumber === "number" && Number.isInteger(record.sourceOfferNumber)
    ? record.sourceOfferNumber
    : index + 1
  const name = typeof record.name === "string" && record.name.trim() ? record.name.trim() : `Товар №${offerNumber}`
  return { offerNumber, name }
}

function priceDecimal(value: string) {
  return new Prisma.Decimal(value.replace(",", "."))
}

function categorySlug(value: string, suffix = 1) {
  const base = (slugify(value) || "category").slice(0, 120)
  if (suffix === 1) return base
  const suffixText = `-${suffix}`
  return `${base.slice(0, Math.max(1, 120 - suffixText.length))}${suffixText}`
}

function productSlug(value: string, suffix = 1) {
  const base = (slugify(value) || "product").slice(0, 120)
  if (suffix === 1) return base
  const suffixText = `-${suffix}`
  return `${base.slice(0, Math.max(1, 120 - suffixText.length))}${suffixText}`
}

export async function POST(request: Request) {
  const authError = await requireAdminResponse()
  if (authError) return authError

  const limit = consumeRateLimit(`product-import:${getClientAddress(request.headers)}`, 3, 60_000)
  if (!limit.allowed) return NextResponse.json({ error: "Слишком много импортов. Повторите через минуту." }, { status: 429 })

  let text: string | null
  try {
    text = await readRequestText(request)
  } catch {
    return NextResponse.json({ error: "Не удалось прочитать данные импорта." }, { status: 400 })
  }
  if (text === null) return NextResponse.json({ error: "Список товаров превышает допустимый размер 4 МБ." }, { status: 413 })

  const parsed = importSchema.safeParse(safeJson(text))
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Проверьте файл импорта." }, { status: 400 })
  }

  const inputProducts = parsed.data.products
  const uploadedUrls = uploadedUrlsFromProducts(inputProducts)
  const duplicateKeys = new Set<string>()
  const accepted: Array<{ index: number; product: ImportProduct }> = []
  const issues: ImportIssue[] = []

  inputProducts.forEach((value, index) => {
    const context = issueContext(value, index)
    const productResult = productSchema.safeParse(value)
    if (!productResult.success) {
      issues.push({
        ...context,
        reasons: [...new Set(productResult.error.issues.map((issue) => issue.message))],
      })
      return
    }

    const product = productResult.data
    const key = slugify(product.slugHint || product.name) || "product"
    const price = priceDecimal(product.price)
    const reasons: string[] = []
    if (price.lessThanOrEqualTo(0)) reasons.push("Цена должна быть больше нуля")
    if (product.oldPrice && priceDecimal(product.oldPrice).lessThanOrEqualTo(price)) {
      reasons.push("Старая цена должна быть больше текущей")
    }
    if (duplicateKeys.has(key)) reasons.push("Товар с таким кодом или названием уже есть в архиве")

    if (reasons.length) {
      issues.push({ ...context, name: product.name, reasons })
      return
    }

    duplicateKeys.add(key)
    accepted.push({ index, product })
  })

  if (issues.length) {
    const validIndexes = accepted.map(({ index }) => index)
    if (!accepted.length) {
      await Promise.allSettled(uploadedUrls.map(deleteUnusedUpload))
      return NextResponse.json({ error: "Не найдено товаров с полным набором данных.", issues, validIndexes }, { status: 422 })
    }
    return NextResponse.json({ needsConfirmation: true, issues, validIndexes }, { status: 409, headers: { "Cache-Control": "no-store" } })
  }

  const products = accepted.map(({ product }) => product)
  const replacedImageUrls: string[] = []

  try {
    const result = await prisma.$transaction(async (tx) => {
      const existingCategories = await tx.category.findMany({ select: { id: true, name: true, slug: true, sortOrder: true } })
      const categoriesByName = new Map(existingCategories.map((category) => [normalizeName(category.name), category]))
      const categoriesBySlug = new Map(existingCategories.map((category) => [category.slug, category]))
      let nextCategorySort = existingCategories.reduce((maximum, category) => Math.max(maximum, category.sortOrder), -1) + 1
      const productSortAggregate = await tx.product.aggregate({ _max: { sortOrder: true } })
      let nextProductSort = (productSortAggregate._max.sortOrder ?? -1) + 1
      let categoriesCreated = 0
      let created = 0
      let updated = 0

      async function findOrCreateCategory(name: string) {
        const key = normalizeName(name)
        const found = categoriesByName.get(key)
        if (found) return found

        let suffix = 1
        let slug = categorySlug(name, suffix)
        while (categoriesBySlug.has(slug) || await tx.category.findUnique({ where: { slug }, select: { id: true } })) {
          suffix += 1
          slug = categorySlug(name, suffix)
        }

        const category = await tx.category.create({
          data: { name, slug, sortOrder: nextCategorySort++, isActive: true },
          select: { id: true, name: true, slug: true, sortOrder: true },
        })
        categoriesByName.set(key, category)
        categoriesBySlug.set(slug, category)
        categoriesCreated += 1
        return category
      }

      for (const item of products) {
        const category = await findOrCreateCategory(item.categoryName)
        const slugHint = productSlug(item.slugHint || item.name)
        const nameSlug = productSlug(item.name)
        const existing = await tx.product.findUnique({
          where: { slug: slugHint },
          include: { images: { select: { url: true } } },
        }) ?? (nameSlug === slugHint ? null : await tx.product.findUnique({
          where: { slug: nameSlug },
          include: { images: { select: { url: true } } },
        }))

        let slug = existing?.slug ?? slugHint
        if (!existing) {
          let suffix = 1
          while (await tx.product.findUnique({ where: { slug }, select: { id: true } })) {
            suffix += 1
            slug = productSlug(slugHint, suffix)
          }
        }

        const price = priceDecimal(item.price)
        const oldPrice = item.oldPrice ? priceDecimal(item.oldPrice) : null
        const data = {
          name: item.name,
          slug,
          shortDescription: item.shortDescription || null,
          description: item.description,
          ingredients: item.ingredients || null,
          weightGrams: item.weightGrams,
          pieces: item.pieces,
          price,
          oldPrice,
          status: item.status,
          sortOrder: item.sortOrder ?? existing?.sortOrder ?? nextProductSort++,
          isNew: item.isNew,
          isPopular: item.isPopular,
          isPromotion: item.isPromotion,
          excludeFromPickupDiscount: item.excludeFromPickupDiscount ?? false,
          categoryId: category.id,
        }

        let productId: string
        if (existing) {
          productId = existing.id
          await tx.product.update({ where: { id: productId }, data })
          updated += 1
          if (item.images.length) replacedImageUrls.push(...existing.images.map((image) => image.url))
        } else {
          const product = await tx.product.create({ data, select: { id: true } })
          productId = product.id
          created += 1
        }

        if (item.images.length) {
          const uniqueImages = Array.from(new Map(item.images.map((image) => [image.url, image])).values())
          await tx.productImage.deleteMany({ where: { productId } })
          await tx.productImage.createMany({
            data: uniqueImages.map((image, sortOrder) => ({ ...image, productId, sortOrder })),
          })
        }
      }

      return { created, updated, categoriesCreated }
    }, { maxWait: 10_000, timeout: 120_000 })

    await Promise.allSettled(replacedImageUrls.map(deleteUnusedUpload))
    revalidateTag("nami-storefront", { expire: 0 })
    revalidatePath("/", "layout")
    revalidatePath("/catalog")
    revalidatePath("/admin", "layout")
    return NextResponse.json({ ...result, total: products.length }, { headers: { "Cache-Control": "no-store" } })
  } catch (error) {
    console.error("[v0] Product import failed", error)
    await Promise.allSettled(uploadedUrls.map(deleteUnusedUpload))
    return NextResponse.json({ error: "Не удалось сохранить товары. Проверьте данные архива и повторите попытку." }, { status: 500 })
  }
}

export async function DELETE(request: Request) {
  const authError = await requireAdminResponse()
  if (authError) return authError

  let text: string | null
  try {
    text = await readRequestText(request)
  } catch {
    return NextResponse.json({ error: "Не удалось прочитать запрос." }, { status: 400 })
  }
  if (text === null) return NextResponse.json({ error: "Слишком большой запрос." }, { status: 413 })

  const parsed = cleanupSchema.safeParse(safeJson(text))
  if (!parsed.success) return NextResponse.json({ error: "Некорректный список файлов для очистки." }, { status: 400 })

  await Promise.allSettled(parsed.data.uploadedUrls.map(deleteUnusedUpload))
  return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } })
}
