import { readFile, realpath } from "node:fs/promises"
import path from "node:path"
import type { Prisma } from "@prisma/client"
import { z } from "zod"
import JSZip from "jszip"
import sharp from "sharp"
import { NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { requireAdmin } from "@/lib/admin-auth"
import { consumeRateLimit, getClientAddress } from "@/lib/rate-limit"
import { publicUploadDirectory } from "@/lib/media"
import { buildProductYml, type ProductYmlExportItem } from "@/lib/product-yml"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

const exportSelectionSchema = z.object({
  scope: z.enum(["all", "category", "selected"]),
  categoryId: z.string().uuid().optional(),
  productIds: z.array(z.string().uuid()).max(5_000).optional(),
}).strict()
type ExportSelection = z.infer<typeof exportSelectionSchema>
const MAX_SELECTION_BODY_BYTES = 256_000

function localImagePath(url: string, publicRoot: string) {
  if (!/^\/(?:uploads|images)\/[A-Za-z0-9._/-]+$/.test(url) || url.includes("..")) return null
  const target = path.resolve(publicRoot, `.${url}`)
  const relative = path.relative(publicRoot, target)
  if (!relative || relative.startsWith("..") || path.isAbsolute(relative)) return null
  return target
}

async function authorizeProductExport(request: Request) {
  try {
    await requireAdmin()
  } catch {
    return NextResponse.json({ error: "Требуется вход администратора." }, { status: 401 })
  }

  const limit = consumeRateLimit(`product-export:${getClientAddress(request.headers)}`, 8, 60_000)
  if (!limit.allowed) return NextResponse.json({ error: "Слишком много экспортов. Повторите позже." }, { status: 429 })
  return null
}

async function createProductExport(request: Request, selection: ExportSelection) {
  const scope = selection.scope
  let where: Prisma.ProductWhereInput = {}
  if (scope === "category") {
    if (!selection.categoryId) return NextResponse.json({ error: "Выберите категорию." }, { status: 400 })
    where = { categoryId: selection.categoryId }
  }
  if (scope === "selected") {
    const productIds = [...new Set(selection.productIds ?? [])]
    if (!productIds.length) return NextResponse.json({ error: "Выберите хотя бы один товар." }, { status: 400 })
    where = { id: { in: productIds } }
  }

  try {
    const products = await prisma.product.findMany({
      where,
      include: {
        category: { select: { name: true } },
        images: { orderBy: { sortOrder: "asc" }, select: { url: true, alt: true } },
      },
      orderBy: [{ category: { sortOrder: "asc" } }, { sortOrder: "asc" }, { name: "asc" }],
    })
    if (!products.length) return NextResponse.json({ error: "В выбранном разделе нет товаров." }, { status: 404 })

    const { publicRoot } = publicUploadDirectory()
    const resolvedPublicRoot = await realpath(publicRoot)
    const zip = new JSZip()
    const missingImages = new Set<string>()
    const ymlProducts: ProductYmlExportItem[] = []

    for (const product of products) {
      const images: ProductYmlExportItem["images"] = []
      for (const [index, image] of product.images.entries()) {
        const target = localImagePath(image.url, publicRoot)
        if (!target) {
          missingImages.add(product.id)
          continue
        }

        try {
          const resolvedTarget = await realpath(/*turbopackIgnore: true*/ target)
          const relative = path.relative(resolvedPublicRoot, resolvedTarget)
          if (relative.startsWith("..") || path.isAbsolute(relative)) {
            missingImages.add(product.id)
            continue
          }

          const source = await readFile(resolvedTarget)
          const processed = sharp(source, { limitInputPixels: 20_000_000, failOn: "error" })
          const metadata = await processed.metadata()
          if (!metadata.format || !["jpeg", "png", "webp", "avif"].includes(metadata.format)) {
            missingImages.add(product.id)
            continue
          }

          const archivePath = `images/${product.id}-${index + 1}.webp`
          const webp = await processed.rotate().resize({ width: 2200, height: 2200, fit: "inside", withoutEnlargement: true }).webp({ quality: 84, effort: 5 }).toBuffer()
          zip.file(archivePath, webp, { compression: "STORE" })
          images.push({ path: archivePath, alt: image.alt || product.name })
        } catch {
          missingImages.add(product.id)
        }
      }

      ymlProducts.push({
        slug: product.slug,
        name: product.name,
        shortDescription: product.shortDescription,
        description: product.description,
        ingredients: product.ingredients,
        weightGrams: product.weightGrams,
        pieces: product.pieces,
        price: product.price.toString(),
        oldPrice: product.oldPrice?.toString() ?? null,
        status: product.status,
        sortOrder: product.sortOrder,
        isNew: product.isNew,
        isPopular: product.isPopular,
        isPromotion: product.isPromotion,
        excludeFromPickupDiscount: product.excludeFromPickupDiscount,
        categoryId: product.categoryId,
        categoryName: product.category.name,
        images,
      })
    }

    const store = await prisma.storeSettings.findUnique({ where: { id: "default" }, select: { name: true } })
    const baseUrl = new URL(request.url).origin
    const yml = buildProductYml({ products: ymlProducts, shopName: store?.name || "Каталог магазина", baseUrl })
    zip.file("products.yml", yml, { compression: "DEFLATE", compressionOptions: { level: 6 } })

    const archive = await zip.generateAsync({ type: "nodebuffer", compression: "DEFLATE", compressionOptions: { level: 6 } })
    const fileName = `products-${new Date().toISOString().slice(0, 10)}.zip`
    return new NextResponse(archive, {
      status: 200,
      headers: {
        "Content-Type": "application/zip",
        "Content-Disposition": `attachment; filename="${fileName}"`,
        "Cache-Control": "no-store",
        "X-Export-Warning-Count": String(missingImages.size),
      },
    })
  } catch (error) {
    console.error("[v0] Product export failed", error)
    return NextResponse.json({ error: "Не удалось сформировать архив товаров." }, { status: 500 })
  }
}

export async function GET(request: Request) {
  const accessError = await authorizeProductExport(request)
  if (accessError) return accessError

  const searchParams = new URL(request.url).searchParams
  const productIds = searchParams.getAll("productId")
  const selection = exportSelectionSchema.safeParse({
    scope: searchParams.get("scope") ?? "all",
    ...(searchParams.has("categoryId") ? { categoryId: searchParams.get("categoryId") } : {}),
    ...(productIds.length ? { productIds } : {}),
  })
  if (!selection.success) return NextResponse.json({ error: "Проверьте параметры экспорта." }, { status: 400 })
  return createProductExport(request, selection.data)
}

export async function POST(request: Request) {
  const accessError = await authorizeProductExport(request)
  if (accessError) return accessError

  const contentLength = Number(request.headers.get("content-length"))
  if (Number.isFinite(contentLength) && contentLength > MAX_SELECTION_BODY_BYTES) {
    return NextResponse.json({ error: "Список товаров для экспорта слишком большой." }, { status: 413 })
  }

  let text: string
  try {
    text = await request.text()
  } catch {
    return NextResponse.json({ error: "Не удалось прочитать выбор товаров." }, { status: 400 })
  }
  if (Buffer.byteLength(text, "utf8") > MAX_SELECTION_BODY_BYTES) {
    return NextResponse.json({ error: "Список товаров для экспорта слишком большой." }, { status: 413 })
  }

  let body: unknown
  try {
    body = JSON.parse(text) as unknown
  } catch {
    return NextResponse.json({ error: "Некорректные параметры экспорта." }, { status: 400 })
  }
  const selection = exportSelectionSchema.safeParse(body)
  if (!selection.success) return NextResponse.json({ error: "Проверьте параметры экспорта." }, { status: 400 })
  return createProductExport(request, selection.data)
}
