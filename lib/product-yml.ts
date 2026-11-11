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
  categoryId: string
  categoryName: string
  images: ProductYmlPicture[]
}

export type ProductYmlImportItem = {
  slugHint: string
  name: string
  categoryName: string
  price: string
  oldPrice: string | null
  shortDescription: string
  description: string
  ingredients: string
  weightGrams: number | null
  pieces: number | null
  sortOrder: number | null
  status: "ACTIVE" | "OUT_OF_STOCK" | "HIDDEN"
  isNew: boolean
  isPopular: boolean
  isPromotion: boolean
  pictures: ProductYmlPicture[]
}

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

export function parseProductYml(xml: string): ProductYmlImportItem[] {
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

  return offers.map((offer, index) => {
    const name = childText(offer, "name") || childText(offer, "model")
    const categoryId = childText(offer, "categoryId")
    const categoryName = categoryNames.get(categoryId) || childText(offer, "category")
    if (!name) throw new Error(`У товара №${index + 1} не указано название.`)
    if (!categoryName) throw new Error(`Для товара «${name}» не найдена категория.`)

    const params = new Map<string, string>()
    for (const param of Array.from(offer.getElementsByTagName("param"))) {
      const key = param.getAttribute("name")?.trim()
      if (key) params.set(key, param.textContent?.trim() ?? "")
    }

    const pictures = Array.from(offer.getElementsByTagName("picture")).map((picture, pictureIndex) => ({
      path: safePicturePath(picture.textContent ?? ""),
      alt: params.get(`v0_image_alt_${pictureIndex + 1}`) || `${name} — фото ${pictureIndex + 1}`,
    }))
    if (pictures.length > 8) throw new Error(`У товара «${name}» больше 8 фотографий.`)

    const currencyId = childText(offer, "currencyId").toUpperCase()
    if (currencyId && currencyId !== "RUB") {
      throw new Error(`У товара «${name}» указана валюта ${currencyId}; поддерживается только RUB.`)
    }

    const status = params.get("v0_status")
    const available = offer.getAttribute("available")?.toLowerCase() !== "false"
    const weight = readNumber(params.get("v0_weightGrams") || childText(offer, "weightGrams"))
    const pieces = readNumber(params.get("v0_pieces") || childText(offer, "pieces"))
    const sortOrder = readNumber(params.get("v0_sortOrder") || "")

    return {
      slugHint: params.get("v0_slug") || childText(offer, "vendorCode"),
      name,
      categoryName,
      price: childText(offer, "price"),
      oldPrice: childText(offer, "oldprice") || null,
      shortDescription: params.get("v0_shortDescription") || childText(offer, "shortDescription"),
      description: childText(offer, "description"),
      ingredients: params.get("v0_ingredients") || childText(offer, "ingredients"),
      weightGrams: weight === null ? null : Math.round(weight),
      pieces: pieces === null ? null : Math.round(pieces),
      sortOrder: sortOrder === null ? null : Math.round(sortOrder),
      status: status === "HIDDEN" || status === "OUT_OF_STOCK" || status === "ACTIVE" ? status : available ? "ACTIVE" : "OUT_OF_STOCK",
      isNew: readBoolean(params.get("v0_isNew") || childText(offer, "isNew")),
      isPopular: readBoolean(params.get("v0_isPopular") || childText(offer, "isPopular")),
      isPromotion: readBoolean(params.get("v0_isPromotion") || childText(offer, "isPromotion")),
      pictures,
    }
  })
}
