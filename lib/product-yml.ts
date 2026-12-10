import { z } from "zod"

export type ProductYmlPicture = {
  path: string
  alt: string
}

export type ProductYmlExportItem = {
  slug: string
  name: string
  shortDescription: string | null
  description: string
  ingredients: string | null
  weightGrams: number | null
  pieces: number | null
  price: string
  oldPrice: string | null
  status: "ACTIVE" | "OUT_OF_STOCK" | "HIDDEN"
  sortOrder: number
  isNew: boolean
  isPopular: boolean
  isPromotion: boolean
  excludeFromPickupDiscount?: boolean
  categoryId: string
  categoryName: string
  images: ProductYmlPicture[]
}

export const productYmlImportFieldsSchema = z.object({
  sourceOfferNumber: z.number().int().min(1).max(500),
  slugHint: z.string().trim().max(120, "Слишком длинный код товара").optional().default(""),
  name: z.string().trim().min(2, "Не указано название товара").max(120, "Название товара длиннее 120 символов"),
  categoryName: z.string().trim().min(2, "Не указана категория товара").max(80, "Название категории длиннее 80 символов"),
  price: z.string().trim().regex(/^\d{1,8}(?:[.,]\d{1,2})?$/, "Не указана или некорректно указана цена"),
  oldPrice: z.string().trim().regex(/^\d{1,8}(?:[.,]\d{1,2})?$/, "Некорректно указана старая цена").nullable(),
  shortDescription: z.string().trim().max(240, "Короткое описание длиннее 240 символов"),
  description: z.string().trim().min(5, "Не указано описание товара").max(5000, "Описание товара длиннее 5000 символов"),
  ingredients: z.string().trim().max(2000, "Состав длиннее 2000 символов"),
  weightGrams: z.number().int().min(1, "Вес должен быть больше нуля").max(100_000, "Вес превышает 100 000 г").nullable(),
  pieces: z.number().int().min(1, "Количество штук должно быть больше нуля").max(1000, "Количество штук превышает 1000").nullable(),
  sortOrder: z.number().int().min(0, "Порядок сортировки не может быть отрицательным").max(100_000, "Порядок сортировки слишком большой").nullable(),
  status: z.enum(["ACTIVE", "OUT_OF_STOCK", "HIDDEN"]),
  isNew: z.boolean(),
  isPopular: z.boolean(),
  isPromotion: z.boolean(),
  excludeFromPickupDiscount: z.boolean().optional().default(false),
}).strict()

export const productYmlImportSchema = productYmlImportFieldsSchema.extend({
  pictures: z.array(z.object({ path: z.string().min(1), alt: z.string().trim().min(1).max(180) }).strict()).max(8, "У товара может быть не более 8 фотографий"),
}).superRefine((product, context) => {
  const price = Number(product.price.replace(",", "."))
  if (!Number.isFinite(price) || price <= 0) {
    context.addIssue({ code: "custom", path: ["price"], message: "Цена товара должна быть больше нуля" })
  }
  if (product.oldPrice && Number(product.oldPrice.replace(",", ".")) <= price) {
    context.addIssue({ code: "custom", path: ["oldPrice"], message: "Старая цена должна быть больше текущей" })
  }
})

export type ProductYmlImportItem = z.infer<typeof productYmlImportSchema>
export type ProductYmlImportIssue = { offerNumber: number; name: string; reasons: string[] }
export type ProductYmlImportResult = { products: ProductYmlImportItem[]; issues: ProductYmlImportIssue[] }

function escapeXml(value: string) {
  return value.replace(/[<>&"']/g, (character) => {
    switch (character) {
      case "<": return "&lt;"
      case ">": return "&gt;"
      case "&": return "&amp;"
      case '"': return "&quot;"
      default: return "&apos;"
    }
  })
}

function formatParam(name: string, value: string) {
  return `<param name="${escapeXml(name)}">${escapeXml(value)}</param>`
}

export function buildProductYml({
  products,
  shopName,
  baseUrl,
}: {
  products: ProductYmlExportItem[]
  shopName: string
  baseUrl: string
}) {
  const categoryIds = [...new Set(products.map((product) => product.categoryId))]
  const categories = new Map(products.map((product) => [product.categoryId, product.categoryName]))
  const categoryNumbers = new Map(categoryIds.map((id, index) => [id, String(index + 1)]))
  const timestamp = new Date().toISOString().slice(0, 16).replace("T", " ")
  const safeBaseUrl = baseUrl.replace(/\/$/, "")

  const categoryXml = categoryIds
    .map((id) => `<category id="${categoryNumbers.get(id)}">${escapeXml(categories.get(id) ?? "")}</category>`)
    .join("\n    ")

  const offerXml = products.map((product, index) => {
    const customParams = [
      formatParam("v0_slug", product.slug),
      formatParam("v0_status", product.status),
      formatParam("v0_sortOrder", String(product.sortOrder)),
      formatParam("v0_shortDescription", product.shortDescription ?? ""),
      formatParam("v0_ingredients", product.ingredients ?? ""),
      formatParam("v0_weightGrams", product.weightGrams === null ? "" : String(product.weightGrams)),
      formatParam("v0_pieces", product.pieces === null ? "" : String(product.pieces)),
      formatParam("v0_isNew", String(product.isNew)),
      formatParam("v0_isPopular", String(product.isPopular)),
      formatParam("v0_isPromotion", String(product.isPromotion)),
      formatParam("v0_excludeFromPickupDiscount", String(Boolean(product.excludeFromPickupDiscount))),
      ...product.images.map((image, index) => formatParam(`v0_image_alt_${index + 1}`, image.alt)),
    ].join("")

    return [
      `  <offer id="${index + 1}" available="${product.status === "ACTIVE" ? "true" : "false"}">`,
      `    <url>${escapeXml(`${safeBaseUrl}/product/${product.slug}`)}</url>`,
      `    <price>${escapeXml(product.price)}</price>`,
      ...(product.oldPrice ? [`    <oldprice>${escapeXml(product.oldPrice)}</oldprice>`] : []),
      "    <currencyId>RUB</currencyId>",
      `    <categoryId>${categoryNumbers.get(product.categoryId)}</categoryId>`,
      ...product.images.map((image) => `    <picture>${escapeXml(image.path)}</picture>`),
      `    <name>${escapeXml(product.name)}</name>`,
      `    <vendorCode>${escapeXml(product.slug)}</vendorCode>`,
      `    <description>${escapeXml(product.description)}</description>`,
      `    ${customParams}`,
      "  </offer>",
    ].join("\n")
  }).join("\n")

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    `<yml_catalog date="${timestamp}">`,
    "  <shop>",
    `    <name>${escapeXml(shopName)}</name>`,
    `    <company>${escapeXml(shopName)}</company>`,
    `    <url>${escapeXml(safeBaseUrl)}</url>`,
    "    <currencies><currency id=\"RUB\" rate=\"1\"/></currencies>",
    "    <categories>",
    `    ${categoryXml}`,
    "    </categories>",
    "    <offers>",
    offerXml,
    "    </offers>",
    "  </shop>",
    "</yml_catalog>",
  ].join("\n")
}

function directChild(parent: Element, name: string) {
  return Array.from(parent.children).find((child) => child.tagName.toLowerCase() === name.toLowerCase()) ?? null
}

function childText(parent: Element, name: string) {
  return directChild(parent, name)?.textContent?.trim() ?? ""
}

function readNumber(value: string) {
  if (!value.trim()) return null
  const parsed = Number(value.trim().replace(",", "."))
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : null
}

function readBoolean(value: string) {
  return ["true", "1", "yes", "да"].includes(value.trim().toLocaleLowerCase("ru-RU"))
}

function safePicturePath(value: string) {
  let path: string
  try {
    path = decodeURIComponent(value.trim()).replaceAll("\\", "/")
  } catch {
    throw new Error(`Некорректный путь к фотографии: ${value || "пустое значение"}`)
  }
  const segments = path.split("/")
  if (
    !path ||
    path.startsWith("/") ||
    /^[a-z][a-z\d+.-]*:/i.test(path) ||
    path.includes("?") ||
    path.includes("#") ||
    segments.some((segment) => !segment || segment === "." || segment === ".." || /[\u0000-\u001f]/.test(segment))
  ) {
    throw new Error(`Небезопасный путь к фотографии: ${value || "пустое значение"}`)
  }
  return path
}

export function parseProductYml(xml: string): ProductYmlImportResult {
  if (xml.length > 3_000_000) throw new Error("Файл YML превышает допустимый размер 3 МБ.")
  if (/<!DOCTYPE|<!ENTITY/i.test(xml)) throw new Error("YML не должен содержать DTD или внешние сущности.")

  const document = new DOMParser().parseFromString(xml, "application/xml")
  if (document.getElementsByTagName("parsererror").length || document.documentElement.tagName.toLowerCase() !== "yml_catalog") {
    throw new Error("Не удалось прочитать XML. Проверьте формат файла YML.")
  }

  const shop = directChild(document.documentElement, "shop")
  if (!shop) throw new Error("В файле YML не найден раздел shop.")

  const categoryNames = new Map<string, string>()
  for (const category of Array.from(shop.getElementsByTagName("category"))) {
    const id = category.getAttribute("id")?.trim()
    const name = category.textContent?.trim()
    if (id && name) categoryNames.set(id, name)
  }

  const offers = Array.from(shop.getElementsByTagName("offer"))
  if (!offers.length) throw new Error("В YML нет товаров для импорта.")
  if (offers.length > 500) throw new Error("За один раз можно импортировать не более 500 товаров.")

  const products: ProductYmlImportItem[] = []
  const issues: ProductYmlImportIssue[] = []

  offers.forEach((offer, index) => {
    const offerNumber = index + 1
    const name = childText(offer, "name") || childText(offer, "model")
    const categoryId = childText(offer, "categoryId")
    const categoryName = categoryNames.get(categoryId) || childText(offer, "category")
    const reasons: string[] = []
    const params = new Map<string, string>()

    for (const param of Array.from(offer.getElementsByTagName("param"))) {
      const key = param.getAttribute("name")?.trim()
      if (key) params.set(key, param.textContent?.trim() ?? "")
    }

    const pictures: ProductYmlPicture[] = []
    const seenPicturePaths = new Set<string>()
    for (const [pictureIndex, picture] of Array.from(offer.getElementsByTagName("picture")).entries()) {
      try {
        const picturePath = safePicturePath(picture.textContent ?? "")
        if (seenPicturePaths.has(picturePath)) continue
        seenPicturePaths.add(picturePath)
        pictures.push({
          path: picturePath,
          alt: (params.get(`v0_image_alt_${pictureIndex + 1}`) || `${name || `Товар №${offerNumber}`} — фото ${pictureIndex + 1}`).slice(0, 180),
        })
      } catch (error) {
        reasons.push(error instanceof Error ? error.message : "Некорректный путь к фотографии")
      }
    }

    const currencyId = childText(offer, "currencyId").toUpperCase()
    if (currencyId && currencyId !== "RUB") {
      reasons.push(`Указана валюта ${currencyId}; поддерживается только RUB`)
    }

    const status = params.get("v0_status")
    const available = offer.getAttribute("available")?.toLowerCase() !== "false"
    const weightText = params.get("v0_weightGrams") || childText(offer, "weightGrams")
    const piecesText = params.get("v0_pieces") || childText(offer, "pieces")
    const sortOrderText = params.get("v0_sortOrder") || ""
    const weight = readNumber(weightText)
    const pieces = readNumber(piecesText)
    const sortOrder = readNumber(sortOrderText)
    if (weightText && weight === null) reasons.push("Некорректно указан вес")
    if (piecesText && pieces === null) reasons.push("Некорректно указано количество штук")
    if (sortOrderText && sortOrder === null) reasons.push("Некорректно указан порядок сортировки")

    const product = productYmlImportSchema.safeParse({
      sourceOfferNumber: offerNumber,
      slugHint: params.get("v0_slug") || childText(offer, "vendorCode"),
      name,
      categoryName,
      price: childText(offer, "price"),
      oldPrice: childText(offer, "oldprice") || null,
      shortDescription: params.get("v0_shortDescription") || childText(offer, "shortDescription"),
      description: childText(offer, "description"),
      ingredients: params.get("v0_ingredients") || childText(offer, "ingredients"),
      weightGrams: weight,
      pieces,
      sortOrder,
      status: status === "HIDDEN" || status === "OUT_OF_STOCK" || status === "ACTIVE" ? status : available ? "ACTIVE" : "OUT_OF_STOCK",
      isNew: readBoolean(params.get("v0_isNew") || childText(offer, "isNew")),
      isPopular: readBoolean(params.get("v0_isPopular") || childText(offer, "isPopular")),
      isPromotion: readBoolean(params.get("v0_isPromotion") || childText(offer, "isPromotion")),
      excludeFromPickupDiscount: readBoolean(params.get("v0_excludeFromPickupDiscount") ?? ""),
      pictures,
    })

    if (!product.success) reasons.push(...product.error.issues.map((issue) => issue.message))
    if (reasons.length) {
      issues.push({
        offerNumber,
        name: name || `Товар №${offerNumber}`,
        reasons: [...new Set(reasons)],
      })
      return
    }

    if (product.success) products.push(product.data)
  })

  return { products, issues }
}
