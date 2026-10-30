import { Prisma, type Banner, type Category, type HomeSection, type PaymentSettings, type Product, type ProductImage, type StoreSettings, type DeliverySettings, type WorkingHours } from "@prisma/client"
import { prisma, isDatabaseConfigured } from "@/lib/db"
import { DEFAULT_BANNER, DEFAULT_DELIVERY_SETTINGS, DEFAULT_HOME_SECTIONS, DEFAULT_PAYMENT_SETTINGS, DEFAULT_STORE_SETTINGS } from "@/lib/site-config"

const productInclude = {
  category: { select: { id: true, name: true, slug: true } },
  images: { orderBy: { sortOrder: "asc" as const }, select: { id: true, url: true, alt: true, sortOrder: true } },
}

type ProductWithDetails = Prisma.ProductGetPayload<{ include: typeof productInclude }>

export type ProductCardData = {
  id: string
  name: string
  slug: string
  shortDescription: string | null
  description: string
  ingredients: string | null
  weightGrams: number | null
  pieces: number | null
  price: string
  oldPrice: string | null
  status: string
  isNew: boolean
  isPopular: boolean
  isPromotion: boolean
  categoryId: string
  categoryName: string
  categorySlug: string
  images: { id: string; url: string; alt: string; sortOrder: number }[]
  imageUrl: string
  imageAlt: string
}

export type PublicStoreSettings = Pick<StoreSettings,
  "id" | "name" | "tagline" | "aboutTitle" | "aboutText" | "phone" | "address" | "instagramUrl" | "vkUrl" | "logoUrl" |
  "primaryColor" | "secondaryColor" | "accentColor" | "acceptingOrders" | "timeZone"
>

export type PublicDeliverySettings = Pick<DeliverySettings,
  "id" | "restaurantAddress" | "latitude" | "longitude" | "deliveryEnabled" | "pickupEnabled"
> & { radiusKm: string; deliveryFee: string; minimumOrder: string }

export type PublicPaymentSettings = Pick<PaymentSettings,
  "id" | "bankName" | "recipientName" | "transferDetails" | "instructions" | "qrCodeImage"
>

export type PublicBanner = Pick<Banner,
  "id" | "title" | "description" | "buttonText" | "href" | "imageUrl" | "imageAlt" | "isActive" | "sortOrder"
>

export type PublicWorkingHours = Pick<WorkingHours, "weekday" | "isClosed" | "intervals">
export type PublicHomeSection = Pick<HomeSection, "key" | "label" | "isActive" | "sortOrder">

export type StoreContext = {
  databaseReady: boolean
  geocoderConfigured: boolean
  settings: PublicStoreSettings
  delivery: PublicDeliverySettings
  payment: PublicPaymentSettings
  workingHours: PublicWorkingHours[]
  banners: PublicBanner[]
  homeSections: PublicHomeSection[]
}

function serializeProduct(product: ProductWithDetails): ProductCardData {
  const images = product.images.map((image: Pick<ProductImage, "id" | "url" | "alt" | "sortOrder">) => ({
    id: image.id,
    url: image.url,
    alt: image.alt,
    sortOrder: image.sortOrder,
  }))
  return {
    id: product.id,
    name: product.name,
    slug: product.slug,
    shortDescription: product.shortDescription,
    description: product.description,
    ingredients: product.ingredients,
    weightGrams: product.weightGrams,
    pieces: product.pieces,
    price: product.price.toString(),
    oldPrice: product.oldPrice?.toString() ?? null,
    status: product.status,
    isNew: product.isNew,
    isPopular: product.isPopular,
    isPromotion: product.isPromotion,
    categoryId: product.categoryId,
    categoryName: product.category.name,
    categorySlug: product.category.slug,
    images,
    imageUrl: images[0]?.url ?? "/images/signature-set.png",
    imageAlt: images[0]?.alt ?? product.name,
  }
}

function serializeCategory(category: Category) {
  return {
    id: category.id,
    name: category.name,
    slug: category.slug,
    description: category.description,
    imageUrl: category.imageUrl,
    sortOrder: category.sortOrder,
    isActive: category.isActive,
  }
}

function serializeBanner(banner: Banner): PublicBanner {
  return {
    id: banner.id,
    title: banner.title,
    description: banner.description,
    buttonText: banner.buttonText,
    href: banner.href,
    imageUrl: banner.imageUrl,
    imageAlt: banner.imageAlt,
    isActive: banner.isActive,
    sortOrder: banner.sortOrder,
  }
}

function defaultContext(databaseReady = false): StoreContext {
  return {
    databaseReady,
    geocoderConfigured: Boolean(process.env.YANDEX_GEOCODER_API_KEY),
    settings: DEFAULT_STORE_SETTINGS,
    delivery: DEFAULT_DELIVERY_SETTINGS,
    payment: DEFAULT_PAYMENT_SETTINGS,
    workingHours: [],
    banners: [DEFAULT_BANNER],
    homeSections: DEFAULT_HOME_SECTIONS,
  }
}

export async function getStoreContext(): Promise<StoreContext> {
  if (!isDatabaseConfigured()) return defaultContext()

  try {
    const [settings, delivery, payment, workingHours, banners, homeSections] = await Promise.all([
      prisma.storeSettings.findUnique({ where: { id: "default" } }),
      prisma.deliverySettings.findUnique({ where: { id: "default" } }),
      prisma.paymentSettings.findUnique({ where: { id: "default" } }),
      prisma.workingHours.findMany({ orderBy: { weekday: "asc" } }),
      prisma.banner.findMany({ where: { isActive: true }, orderBy: { sortOrder: "asc" } }),
      prisma.homeSection.findMany({ orderBy: { sortOrder: "asc" } }),
    ])

  return {
    databaseReady: true,
    geocoderConfigured: Boolean(process.env.YANDEX_GEOCODER_API_KEY),
    settings: { ...DEFAULT_STORE_SETTINGS, ...settings },
      delivery: {
        ...DEFAULT_DELIVERY_SETTINGS,
        ...delivery,
        radiusKm: delivery?.radiusKm.toString() ?? DEFAULT_DELIVERY_SETTINGS.radiusKm,
        deliveryFee: delivery?.deliveryFee.toString() ?? DEFAULT_DELIVERY_SETTINGS.deliveryFee,
        minimumOrder: delivery?.minimumOrder.toString() ?? DEFAULT_DELIVERY_SETTINGS.minimumOrder,
      },
      payment: { ...DEFAULT_PAYMENT_SETTINGS, ...payment },
      workingHours: workingHours.map(({ weekday, isClosed, intervals }) => ({ weekday, isClosed, intervals })),
      banners: banners.length ? banners.map(serializeBanner) : [DEFAULT_BANNER],
      homeSections: homeSections.length
        ? homeSections.map(({ key, label, isActive, sortOrder }) => ({ key, label, isActive, sortOrder }))
        : DEFAULT_HOME_SECTIONS,
    }
  } catch (error) {
    console.error("[nami] Store settings could not be loaded.", error instanceof Error ? error.message : "Unknown database error")
    return defaultContext(false)
  }
}

export async function getPublicCategories() {
  if (!isDatabaseConfigured()) return { databaseReady: false, categories: [] as ReturnType<typeof serializeCategory>[] }
  try {
    const categories = await prisma.category.findMany({
      where: { isActive: true },
      orderBy: { sortOrder: "asc" },
    })
    return { databaseReady: true, categories: categories.map(serializeCategory) }
  } catch (error) {
    console.error("[nami] Categories could not be loaded.", error instanceof Error ? error.message : "Unknown database error")
    return { databaseReady: false, categories: [] as ReturnType<typeof serializeCategory>[] }
  }
}

export async function getCatalog(options: {
  categorySlug?: string
  query?: string
  page?: number
  pageSize?: number
  sort?: string
} = {}) {
  const page = Math.max(1, options.page ?? 1)
  const pageSize = Math.min(36, Math.max(1, options.pageSize ?? 12))
  const query = options.query?.trim().slice(0, 100) ?? ""
  const empty = { databaseReady: false, products: [] as ProductCardData[], categories: [] as ReturnType<typeof serializeCategory>[], total: 0, page, pageSize }
  if (!isDatabaseConfigured()) return empty

  try {
    const where: Prisma.ProductWhereInput = {
      status: { in: ["ACTIVE", "OUT_OF_STOCK"] },
      category: { isActive: true },
      ...(options.categorySlug ? { category: { slug: options.categorySlug, isActive: true } } : {}),
      ...(options.sort === "popular" ? { isPopular: true } : {}),
      ...(options.sort === "new" ? { isNew: true } : {}),
      ...(options.sort === "offers" ? { isPromotion: true } : {}),
    }
    const orderBy: Prisma.ProductOrderByWithRelationInput[] = options.sort === "price-asc"
        ? [{ price: "asc" }, { sortOrder: "asc" }]
      : options.sort === "price-desc"
        ? [{ price: "desc" }, { sortOrder: "asc" }]
        : options.sort === "new"
        ? [{ createdAt: "desc" }, { sortOrder: "asc" }]
        : options.sort === "popular"
          ? [{ isPopular: "desc" }, { sortOrder: "asc" }, { createdAt: "desc" }]
          : [{ sortOrder: "asc" }, { createdAt: "desc" }]
    const [rows, total, categoryRows] = await Promise.all([
      prisma.product.findMany({
        where,
        include: productInclude,
        orderBy,
        skip: query ? undefined : (page - 1) * pageSize,
        take: query ? 500 : pageSize,
      }),
      query ? Promise.resolve(null) : prisma.product.count({ where }),
      prisma.category.findMany({ where: { isActive: true }, orderBy: { sortOrder: "asc" } }),
    ])
    const searchTerm = query.toLocaleLowerCase("ru-RU")
    const matchingRows = query
      ? rows.filter((product) => `${product.name} ${product.ingredients ?? ""}`.toLocaleLowerCase("ru-RU").includes(searchTerm))
      : rows
    const pageRows = query ? matchingRows.slice((page - 1) * pageSize, page * pageSize) : matchingRows

    return {
      databaseReady: true,
      products: pageRows.map(serializeProduct),
      categories: categoryRows.map(serializeCategory),
      total: total ?? matchingRows.length,
      page,
      pageSize,
    }
  } catch (error) {
    console.error("[nami] Catalog could not be loaded.", error instanceof Error ? error.message : "Unknown database error")
    return empty
  }
}

export async function getProductsByFlag(flag: "isPopular" | "isNew" | "isPromotion", take = 4) {
  if (!isDatabaseConfigured()) return { databaseReady: false, products: [] as ProductCardData[] }
  try {
    const rows = await prisma.product.findMany({
      where: { status: "ACTIVE", [flag]: true, category: { isActive: true } },
      include: productInclude,
      orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }],
      take: Math.min(12, take),
    })
    return { databaseReady: true, products: rows.map(serializeProduct) }
  } catch (error) {
    console.error("[nami] Featured products could not be loaded.", error instanceof Error ? error.message : "Unknown database error")
    return { databaseReady: false, products: [] as ProductCardData[] }
  }
}

export async function getProductBySlug(slug: string) {
  if (!isDatabaseConfigured()) return { databaseReady: false, product: null as ProductCardData | null }
  try {
    const product = await prisma.product.findFirst({
      where: { slug, status: { in: ["ACTIVE", "OUT_OF_STOCK"] }, category: { isActive: true } },
      include: productInclude,
    })
    return { databaseReady: true, product: product ? serializeProduct(product) : null }
  } catch (error) {
    console.error("[nami] Product could not be loaded.", error instanceof Error ? error.message : "Unknown database error")
    return { databaseReady: false, product: null as ProductCardData | null }
  }
}

export async function getCategoryBySlug(slug: string) {
  if (!isDatabaseConfigured()) return { databaseReady: false, category: null, products: [] as ProductCardData[] }
  try {
    const category = await prisma.category.findFirst({ where: { slug, isActive: true } })
    if (!category) return { databaseReady: true, category: null, products: [] as ProductCardData[] }
    const products = await prisma.product.findMany({
      where: { categoryId: category.id, status: { in: ["ACTIVE", "OUT_OF_STOCK"] } },
      include: productInclude,
      orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }],
    })
    return { databaseReady: true, category: serializeCategory(category), products: products.map(serializeProduct) }
  } catch (error) {
    console.error("[nami] Category page could not be loaded.", error instanceof Error ? error.message : "Unknown database error")
    return { databaseReady: false, category: null, products: [] as ProductCardData[] }
  }
}

export async function getPublicProductsByIds(ids: string[]) {
  if (!isDatabaseConfigured() || ids.length === 0) return { databaseReady: isDatabaseConfigured(), products: [] as ProductCardData[] }
  try {
    const rows = await prisma.product.findMany({
      where: { id: { in: ids }, status: { in: ["ACTIVE", "OUT_OF_STOCK"] }, category: { isActive: true } },
      include: productInclude,
      orderBy: { sortOrder: "asc" },
    })
    return { databaseReady: true, products: rows.map(serializeProduct) }
  } catch (error) {
    console.error("[nami] Requested products could not be loaded.", error instanceof Error ? error.message : "Unknown database error")
    return { databaseReady: false, products: [] as ProductCardData[] }
  }
}
