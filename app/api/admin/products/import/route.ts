import { Prisma } from "@prisma/client"
import { revalidatePath, revalidateTag } from "next/cache"
import { NextResponse } from "next/server"
import { z } from "zod"
import { prisma } from "@/lib/db"
import { requireAdmin } from "@/lib/admin-auth"
import { consumeRateLimit, getClientAddress } from "@/lib/rate-limit"
import { deleteUnusedUpload } from "@/lib/media"
import { slugify } from "@/lib/slug"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

const MAX_IMPORT_PAYLOAD_BYTES = 4_000_000
const uploadedImageUrl = z.string().regex(/^\/uploads\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.webp$/i)
const imageSchema = z.object({ url: uploadedImageUrl, alt: z.string().trim().min(1).max(180) }).strict()
const productSchema = z.object({
  slugHint: z.string().trim().max(120).optional().default(""),
  name: z.string().trim().min(2).max(120),
  categoryName: z.string().trim().min(2).max(80),
  price: z.string().regex(/^\d{1,8}(?:[.,]\d{1,2})?$/),
  oldPrice: z.string().regex(/^\d{1,8}(?:[.,]\d{1,2})?$/).nullable(),
  shortDescription: z.string().trim().max(240),
  description: z.string().trim().max(5000),
  ingredients: z.string().trim().max(2000),
  weightGrams: z.number().int().min(1).max(100_000).nullable(),
  pieces: z.number().int().min(1).max(1000).nullable(),
  status: z.enum(["ACTIVE", "OUT_OF_STOCK", "HIDDEN"]),
  sortOrder: z.number().int().min(0).max(100_000).nullable(),
  isNew: z.boolean(),
  isPopular: z.boolean(),
  isPromotion: z.boolean(),
  images: z.array(imageSchema).max(8),
}).strict()
const importSchema = z.object({ products: z.array(productSchema).min(1).max(500) }).strict()
const cleanupSchema = z.object({ uploadedUrls: z.array(uploadedImageUrl).max(500) }).strict()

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
  return value.trim().toLocaleLowerCase("ru-RU")
}

function priceDecimal(value: string) {
  return new Prisma.Decimal(value.replace(",", "."))
}

function categorySlug(value: string, suffix = 1) {
  const base = slugify(value) || "category"
  return suffix === 1 ? base : `${base}-${suffix}`
}

function productSlug(value: string, suffix = 1) {
  const base = slugify(value) || "product"
  return suffix === 1 ? base : `${base}-${suffix}`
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

  const products = parsed.data.products
  const duplicateKeys = new Set<string>()
  for (const product of products) {
    const key = slugify(product.slugHint || product.name) || "product"
    if (duplicateKeys.has(key)) {
      return NextResponse.json({ error: `В архиве повторяется товар «${product.name}».` }, { status: 400 })
    }
    duplicateKeys.add(key)

    const price = priceDecimal(product.price)
    if (price.lessThanOrEqualTo(0)) {
      return NextResponse.json({ error: `У товара «${product.name}» цена должна быть больше нуля.` }, { status: 400 })
    }
    if (product.oldPrice && priceDecimal(product.oldPrice).lessThanOrEqualTo(price)) {
      return NextResponse.json({ error: `Старая цена товара «${product.name}» должна быть больше текущей.` }, { status: 400 })
    }
  }

  const uploadedUrls = [...new Set(products.flatMap((product) => product.images.map((image) => image.url)))]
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
          description: item.description || item.shortDescription || item.name,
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
          await tx.productImage.deleteMany({ where: { productId } })
          await tx.productImage.createMany({
            data: item.images.map((image, sortOrder) => ({ ...image, productId, sortOrder })),
          })
        }
      }

      return { created, updated, categoriesCreated }
    }, { maxWait: 10_000, timeout: 120_000 })

    await Promise.allSettled(replacedImageUrls.map(deleteUnusedUpload))
    revalidateTag("nami-storefront", "max")
    revalidatePath("/", "layout")
    revalidatePath("/catalog")
    revalidatePath("/admin/products")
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
