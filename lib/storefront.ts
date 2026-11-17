// Типы моделей Prisma и сам Prisma для построения запросов
import { Prisma, type Banner, type Category, type HomeSection, type PaymentSettings, type Product, type ProductImage, type StoreSettings, type DeliverySettings, type WorkingHours } from "@prisma/client"
// Кэширование результатов запросов средствами Next.js
import { unstable_cache } from "next/cache"
// Клиент базы и проверка настройки базы
import { prisma, isDatabaseConfigured } from "@/lib/db"
// Запись событий в журнал
import { logAppEvent } from "@/lib/app-logger"
// Настройки интеграций загружаются только для страниц, которым нужен геокодер
import { getIntegrationConfig } from "@/lib/integrations"
import { parseBannerCtaSettings, type BannerCtaSettings } from "@/lib/banner-cta"
// Значения по умолчанию на случай пустой базы
import { DEFAULT_BANNER, DEFAULT_DELIVERY_SETTINGS, DEFAULT_HOME_SECTIONS, DEFAULT_PAYMENT_SETTINGS, DEFAULT_STORE_SETTINGS } from "@/lib/site-config"
import { getMenuProductOrderBy, orderMenuCategories, parseMenuDisplaySettings } from "@/lib/menu-display-order"

// Какие связанные данные подгружать вместе с товаром
const productInclude = {
  // Категория товара (только нужные поля)
  category: { select: { id: true, name: true, slug: true } },
  // Фотографии товара в порядке сортировки
  images: { orderBy: { sortOrder: "asc" as const }, select: { id: true, url: true, alt: true, sortOrder: true } },
}

// Тип товара вместе с категорией и фотографиями
type ProductWithDetails = Prisma.ProductGetPayload<{ include: typeof productInclude }>
// Параметры кэша витрины: обновление раз в 120 секунд и общий тег для сброса
const storefrontCacheOptions = { revalidate: 120, tags: ["nami-storefront"] }

// Данные товара для карточек на витрине (то, что уходит в браузер)
export type ProductCardData = {
  // Идентификатор
  id: string
  // Название
  name: string
  // Адрес-слаг
  slug: string
  // Короткое описание
  shortDescription: string | null
  // Полное описание
  description: string
  // Состав
  ingredients: string | null
  // Вес в граммах
  weightGrams: number | null
  // Количество штук
  pieces: number | null
  // Цена строкой
  price: string
  // Старая цена строкой
  oldPrice: string | null
  // Статус товара
  status: string
  // Новинка
  isNew: boolean
  // Популярный
  isPopular: boolean
  // Акция
  isPromotion: boolean
  // Идентификатор категории
  categoryId: string
  // Название категории
  categoryName: string
  // Слаг категории
  categorySlug: string
  // Все фотографии
  images: { id: string; url: string; alt: string; sortOrder: number }[]
  // Главное фото
  imageUrl: string
  // Описание главного фото
  imageAlt: string
}

// Публичные настройки магазина (без секретов)
export type PublicStoreSettings = Pick<StoreSettings,
  "id" | "name" | "brandSubtitle" | "tagline" | "aboutTitle" | "aboutText" | "homeCategoryRows" | "homeCategoryDisplayMode" | "homeCategoryGridTemplateRows" | "homeCategoryGridAutoColumns" | "homeCategoryShape" | "homeCategoryShowText" | "homeCategoryShowArrow" | "homeCategoryHoverAnimation" | "phone" | "address" | "instagramUrl" | "vkUrl" | "telegramUrl" | "whatsappUrl" | "youtubeUrl" | "email" | "footerNote" | "logoUrl" | "faviconUrl" |
  "primaryColor" | "secondaryColor" | "accentColor" | "darkPrimaryColor" | "darkSecondaryColor" | "darkAccentColor" | "lightPrimaryForegroundColor" | "lightSecondaryForegroundColor" | "lightAccentForegroundColor" | "darkPrimaryForegroundColor" | "darkSecondaryForegroundColor" | "darkAccentForegroundColor" | "lightCardColor" | "lightTextColor" | "darkCardColor" | "darkTextColor" | "lightBackgroundMode" | "lightBackgroundColor" | "lightBackgroundColor2" | "lightBackgroundAngle" | "darkBackgroundMode" | "darkBackgroundColor" | "darkBackgroundColor2" | "darkBackgroundAngle" | "footerColorLight" | "footerColorDark" | "footerTextColorLight" | "footerTextColorDark" | "linkHoverColorLight" | "linkHoverColorDark" | "defaultTheme" | "themeToggleEnabled" | "acceptingOrders" | "preordersEnabled" | "preorderIntervalMinutes" | "deliveryPreorderLeadMinutes" | "pickupPreorderLeadMinutes" | "timeZone" | "statusBannerEnabled" | "statusBannerMode" | "statusBannerText" | "footerVisibility" | "contactWidgetEnabled" | "contactWidgetUrl" | "contactWidgetIcon" | "contactWidgetCustomSvg" | "contactWidgetCustomSvgColor" | "contactWidgetColorMode" | "contactWidgetCustomSvgSize" | "contactWidgetCustomSvgOffsetX" | "contactWidgetCustomSvgOffsetY" | "contactWidgetLabel" | "mobileMenuLinks"
>

// Публичные настройки доставки; денежные поля превращены в строки
export type PublicDeliverySettings = Pick<DeliverySettings,
  "id" | "restaurantAddress" | "latitude" | "longitude" | "deliveryEnabled" | "pickupEnabled" | "pickupDiscountPercent" | "freeDeliveryThresholdEnabled"
> & {
  radiusKm: string
  deliveryFee: string
  minimumOrder: string
  minimumDeliveryOrder: string
}

// Публичные настройки оплаты
export type PublicPaymentSettings = Pick<PaymentSettings,
  "id" | "enabled" | "deliveryCashEnabled" | "deliveryTransferEnabled" | "pickupCashEnabled" | "pickupTransferEnabled" | "bankName" | "recipientName" | "transferPhone" | "transferCardNumber" | "transferDetails" | "instructions" | "showInstructions" | "qrCodeImage"
>

// Допустимая тема показа баннера
export type BannerTheme = "LIGHT" | "DARK" | "BOTH"

// Публичные данные баннера
export type PublicBanner = Omit<Pick<Banner,
  "id" | "imageUrl" | "tabletImageUrl" | "mobileImageUrl" | "overlayColor" | "overlayOpacity" | "isActive" | "sortOrder" | "theme"
>, "theme"> & { theme: BannerTheme; ctaSettings: BannerCtaSettings }

// Часы работы на один день недели
export type PublicWorkingHours = Pick<WorkingHours, "weekday" | "isClosed" | "intervals">
// Секция главной страницы
export type PublicHomeSection = Pick<HomeSection, "key" | "label" | "isActive" | "sortOrder" | "spacingBefore" | "spacingAfter">

// Общий контекст магазина, доступный всем страницам витрины
export type StoreContext = {
  // Работает ли база
  databaseReady: boolean
  // Подключён ли геокодер адресов
  geocoderConfigured: boolean
  // Настройки магазина
  settings: PublicStoreSettings
  // Настройки доставки
  delivery: PublicDeliverySettings
  // Настройки оплаты
  payment: PublicPaymentSettings
  // График работы
  workingHours: PublicWorkingHours[]
  // Баннеры
  banners: PublicBanner[]
  // Секции главной
  homeSections: PublicHomeSection[]
}

// Превращает товар из базы в объект для витрины
function serializeProduct(product: ProductWithDetails): ProductCardData {
  // Оставляем у фотографий только нужные поля
  const images = product.images.map((image: Pick<ProductImage, "id" | "url" | "alt" | "sortOrder">) => ({
    // Идентификатор фото
    id: image.id,
    // Адрес фото
    url: image.url,
    // Описание фото
    alt: image.alt,
    // Порядок фото
    sortOrder: image.sortOrder,
  }))
  // Собираем итоговый объект
  return {
    // Основные поля копируются как есть
    id: product.id,
    name: product.name,
    slug: product.slug,
    shortDescription: product.shortDescription,
    description: product.description,
    ingredients: product.ingredients,
    weightGrams: product.weightGrams,
    pieces: product.pieces,
    // Decimal превращаем в строку, чтобы передать в браузер
    price: product.price.toString(),
    // Старая цена тоже строкой, если она есть
    oldPrice: product.oldPrice?.toString() ?? null,
    status: product.status,
    isNew: product.isNew,
    isPopular: product.isPopular,
    isPromotion: product.isPromotion,
    categoryId: product.categoryId,
    // Данные категории берём из связанной записи
    categoryName: product.category.name,
    categorySlug: product.category.slug,
    images,
    // Главное фото — первое, иначе запасная картинка
    imageUrl: images[0]?.url ?? "/images/signature-set.png",
    // Описание главного фото, иначе название товара
    imageAlt: images[0]?.alt ?? product.name,
  }
}

// Превращает категорию из базы в простой объект
function serializeCategory(category: Category) {
  // Копируем только нужные поля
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

// Превращает баннер из базы в публичный объект
function serializeBanner(banner: Banner): PublicBanner {
  // Копируем только публичные поля
  return {
    id: banner.id,
    imageUrl: banner.imageUrl,
    tabletImageUrl: banner.tabletImageUrl,
    mobileImageUrl: banner.mobileImageUrl,
    overlayColor: banner.overlayColor,
    overlayOpacity: banner.overlayOpacity,
    theme: banner.theme === "LIGHT" || banner.theme === "DARK" ? banner.theme : "BOTH",
    ctaSettings: parseBannerCtaSettings(banner.ctaSettings),
    isActive: banner.isActive,
    sortOrder: banner.sortOrder,
  }
}

// Контекст по умолчанию — используется, когда база недоступна
function defaultContext(databaseReady = false): StoreContext {
  // Собираем контекст из значений по умолчанию
  return {
    // Состояние базы
    databaseReady,
    // Геокодер считается подключённым, если ключ есть в окружении
    geocoderConfigured: Boolean(process.env.YANDEX_GEOCODER_API_KEY),
    // Настройки магазина по умолчанию
    settings: DEFAULT_STORE_SETTINGS,
    // Доставка по умолчанию
    delivery: DEFAULT_DELIVERY_SETTINGS,
    // Оплата по умолчанию
    payment: DEFAULT_PAYMENT_SETTINGS,
    // График не задан
    workingHours: [],
    // Один баннер по умолчанию
    banners: [DEFAULT_BANNER],
    // Секции главной по умолчанию
    homeSections: DEFAULT_HOME_SECTIONS,
  }
}

// Загружает контекст магазина из базы и кэширует его на 120 секунд
const getCachedStoreContext = unstable_cache(async (): Promise<StoreContext> => {
  // Параллельно загружаем публичные настройки магазина
  const [settings, delivery, payment, workingHours, banners, homeSections] = await Promise.all([
    // Основные настройки магазина
    prisma.storeSettings.findUnique({
      where: { id: "default" },
      select: { id: true, name: true, brandSubtitle: true, tagline: true, aboutTitle: true, aboutText: true, homeCategoryRows: true, homeCategoryDisplayMode: true, homeCategoryGridTemplateRows: true, homeCategoryGridAutoColumns: true, homeCategoryShape: true, homeCategoryShowText: true, homeCategoryShowArrow: true, homeCategoryHoverAnimation: true, phone: true, address: true, instagramUrl: true, vkUrl: true, telegramUrl: true, whatsappUrl: true, youtubeUrl: true, email: true, footerNote: true, logoUrl: true, faviconUrl: true, primaryColor: true, secondaryColor: true, accentColor: true, darkPrimaryColor: true, darkSecondaryColor: true, darkAccentColor: true, lightPrimaryForegroundColor: true, lightSecondaryForegroundColor: true, lightAccentForegroundColor: true, darkPrimaryForegroundColor: true, darkSecondaryForegroundColor: true, darkAccentForegroundColor: true, lightCardColor: true, lightTextColor: true, darkCardColor: true, darkTextColor: true, lightBackgroundMode: true, lightBackgroundColor: true, lightBackgroundColor2: true, lightBackgroundAngle: true, darkBackgroundMode: true, darkBackgroundColor: true, darkBackgroundColor2: true, darkBackgroundAngle: true, footerColorLight: true, footerColorDark: true, footerTextColorLight: true, footerTextColorDark: true, linkHoverColorLight: true, linkHoverColorDark: true, defaultTheme: true, themeToggleEnabled: true, acceptingOrders: true, timeZone: true, statusBannerEnabled: true, statusBannerMode: true, statusBannerText: true, footerVisibility: true, contactWidgetEnabled: true, contactWidgetUrl: true, contactWidgetIcon: true, contactWidgetCustomSvg: true, contactWidgetCustomSvgColor: true, contactWidgetColorMode: true, contactWidgetCustomSvgSize: true, contactWidgetCustomSvgOffsetX: true, contactWidgetCustomSvgOffsetY: true, contactWidgetLabel: true, mobileMenuLinks: true, preordersEnabled: true, preorderIntervalMinutes: true, deliveryPreorderLeadMinutes: true, pickupPreorderLeadMinutes: true },
    }),
    // Настройки доставки
    prisma.deliverySettings.findUnique({
      where: { id: "default" },
      select: { id: true, restaurantAddress: true, latitude: true, longitude: true, radiusKm: true, deliveryFee: true, minimumOrder: true, minimumDeliveryOrder: true, deliveryEnabled: true, pickupEnabled: true, pickupDiscountPercent: true, freeDeliveryThresholdEnabled: true },
    }),
    // Настройки оплаты
    prisma.paymentSettings.findUnique({
      where: { id: "default" },
      select: { id: true, enabled: true, deliveryCashEnabled: true, deliveryTransferEnabled: true, pickupCashEnabled: true, pickupTransferEnabled: true, bankName: true, recipientName: true, transferPhone: true, transferCardNumber: true, transferDetails: true, instructions: true, showInstructions: true, qrCodeImage: true },
    }),
    // График работы по дням недели
    prisma.workingHours.findMany({ orderBy: { weekday: "asc" }, select: { weekday: true, isClosed: true, intervals: true } }),
    // Активные баннеры
    prisma.banner.findMany({ where: { isActive: true }, orderBy: { sortOrder: "asc" } }),
    // Секции главной страницы
    prisma.homeSection.findMany({ orderBy: { sortOrder: "asc" }, select: { key: true, label: true, isActive: true, sortOrder: true, spacingBefore: true, spacingAfter: true } }),
  ])

  const mergedPayment = { ...DEFAULT_PAYMENT_SETTINGS, ...payment }
  const publicPayment: PublicPaymentSettings = mergedPayment.enabled ? mergedPayment : {
    ...mergedPayment,
    bankName: "",
    recipientName: "",
    transferPhone: "",
    transferCardNumber: "",
    transferDetails: "",
    instructions: "",
    qrCodeImage: null,
  }

  // Собираем итоговый контекст
  return {
    // База работает
    databaseReady: true,
    // По умолчанию учитываем только ключ из окружения; сохранённые ключи загружаются отдельно по запросу
    geocoderConfigured: Boolean(process.env.YANDEX_GEOCODER_API_KEY),
    // Настройки из базы поверх значений по умолчанию
    settings: { ...DEFAULT_STORE_SETTINGS, ...settings },
    // Доставка: значения по умолчанию, затем из базы
    delivery: {
      ...DEFAULT_DELIVERY_SETTINGS,
      ...delivery,
      // Денежные поля превращаем в строки
      radiusKm: delivery?.radiusKm.toString() ?? DEFAULT_DELIVERY_SETTINGS.radiusKm,
      deliveryFee: delivery?.deliveryFee.toString() ?? DEFAULT_DELIVERY_SETTINGS.deliveryFee,
      minimumOrder: delivery?.minimumOrder.toString() ?? DEFAULT_DELIVERY_SETTINGS.minimumOrder,
      minimumDeliveryOrder: delivery?.minimumDeliveryOrder.toString() ?? DEFAULT_DELIVERY_SETTINGS.minimumDeliveryOrder,
    },
    // Публичные реквизиты скрываются, если плагин выключен
    payment: publicPayment,
    // График работы в простом виде
    workingHours: workingHours.map(({ weekday, isClosed, intervals }) => ({ weekday, isClosed, intervals })),
    // Баннеры из базы или баннер по умолчанию
    banners: banners.length ? banners.map(serializeBanner) : [DEFAULT_BANNER],
    // Секции из базы или по умолчанию
    homeSections: homeSections.length
      ? homeSections.map(({ key, label, isActive, sortOrder, spacingBefore, spacingAfter }) => ({ key, label, isActive, sortOrder, spacingBefore, spacingAfter }))
      : DEFAULT_HOME_SECTIONS,
  }
  // Ключ кэша и параметры обновления
}, ["nami-store-context-v19"], { revalidate: 120, tags: ["nami-storefront"] })

// Публичная функция получения контекста магазина
export async function getStoreContext(options: { includeIntegrationConfig?: boolean } = {}): Promise<StoreContext> {
  // Если база не настроена — отдаём значения по умолчанию
  if (!isDatabaseConfigured()) return defaultContext()
  // Пробуем получить публичные настройки из кэша или базы
  try {
    const context = await getCachedStoreContext()
    if (!options.includeIntegrationConfig) return context

    const integrations = await getIntegrationConfig()
    return { ...context, geocoderConfigured: Boolean(integrations.yandexGeocoderApiKey) }
  } catch (error) {
    // Записываем ошибку
    await logAppEvent({ level: "ERROR", category: "database", event: "store.settings_load_failed", message: "Store settings could not be loaded.", route: "store.context", metadata: { errorType: error instanceof Error ? error.name : "UnknownError" } })
    // Показываем витрину в резервном режиме
    return defaultContext(false)
  }
}

// Список активных категорий (кэшируется)
export const getPublicCategories = unstable_cache(async () => {
  // Без базы категорий нет
  if (!isDatabaseConfigured()) return { databaseReady: false, categories: [] as ReturnType<typeof serializeCategory>[] }
  // Защищаемся от ошибок базы
  try {
    // Читаем активные категории по порядку сортировки
    const categories = await prisma.category.findMany({
      where: { isActive: true },
      orderBy: { sortOrder: "asc" },
    })
    // Возвращаем подготовленные данные
    return { databaseReady: true, categories: categories.map(serializeCategory) }
  } catch (error) {
    // Пишем ошибку в журнал
    await logAppEvent({ level: "ERROR", category: "database", event: "store.categories_load_failed", message: "Store categories could not be loaded.", route: "store.categories", metadata: { errorType: error instanceof Error ? error.name : "UnknownError" } })
    // Возвращаем пустой список
    return { databaseReady: false, categories: [] as ReturnType<typeof serializeCategory>[] }
  }
}, ["nami-public-categories-v1"], storefrontCacheOptions)

// Загрузка каталога без кэша: фильтры, поиск, сортировка, постраничный вывод
const getCatalogUncached = async (options: {
  // Слаг категории для фильтра
  categorySlug?: string
  // Поисковый запрос
  query?: string
  // Номер страницы
  page?: number
  // Размер страницы
  pageSize?: number
  // Вариант сортировки
  sort?: string
} = {}) => {
  // Номер страницы не меньше 1
  const page = Math.max(1, options.page ?? 1)
  // Размер страницы от 1 до 36
  const pageSize = Math.min(36, Math.max(1, options.pageSize ?? 12))
  // Поисковый запрос не длиннее 100 символов
  const query = options.query?.trim().slice(0, 100) ?? ""
  // Пустой результат на случай ошибок
  const empty = { databaseReady: false, products: [] as ProductCardData[], categories: [] as ReturnType<typeof serializeCategory>[], total: 0, page, pageSize }
  // Без базы возвращаем пустой результат
  if (!isDatabaseConfigured()) return empty

  // Защищаемся от ошибок базы
  try {
    // Условия отбора товаров
    const where: Prisma.ProductWhereInput = {
      // Показываем только доступные и «нет в наличии»
      status: { in: ["ACTIVE", "OUT_OF_STOCK"] },
      // Категория должна быть активной
      category: { isActive: true },
      // Фильтр по выбранной категории
      ...(options.categorySlug ? { category: { slug: options.categorySlug, isActive: true } } : {}),
      // Режим «популярное»
      ...(options.sort === "popular" ? { isPopular: true } : {}),
      // Режим «новинки»
      ...(options.sort === "new" ? { isNew: true } : {}),
      // Режим «акции»
      ...(options.sort === "offers" ? { isPromotion: true } : {}),
    }

    if (options.sort) {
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
    }

    const [categoryRows, savedSettings, total] = await Promise.all([
      prisma.category.findMany({ where: { isActive: true }, orderBy: [{ sortOrder: "asc" }, { name: "asc" }] }),
      prisma.menuDisplaySettings.findUnique({ where: { id: "default" }, select: { categoryOrder: true, categorySorts: true, globalSort: true } }),
      prisma.product.count({ where }),
    ])
    const menuSettings = parseMenuDisplaySettings(savedSettings)
    const categories = orderMenuCategories(categoryRows, menuSettings.categoryOrder)
    let orderedIds: string[]

    if (menuSettings.globalSort === "categories") {
      const productGroups = await Promise.all(categories
        .filter((category) => !options.categorySlug || category.slug === options.categorySlug)
        .map((category) => prisma.product.findMany({
          where: { ...where, categoryId: category.id },
          select: { id: true },
          orderBy: getMenuProductOrderBy(menuSettings.categorySorts[category.id] ?? "newest"),
        })))
      orderedIds = productGroups.flatMap((group) => group.map(({ id }) => id))
    } else {
      const products = await prisma.product.findMany({ where, select: { id: true }, orderBy: getMenuProductOrderBy(menuSettings.globalSort) })
      orderedIds = products.map(({ id }) => id)
    }

    let matchingIds = orderedIds
    let resultTotal = total
    if (query) {
      const candidateIds = orderedIds.slice(0, 500)
      const candidates = candidateIds.length
        ? await prisma.product.findMany({ where: { id: { in: candidateIds } }, select: { id: true, name: true, ingredients: true } })
        : []
      const candidatesById = new Map(candidates.map((product) => [product.id, product]))
      const searchTerm = query.toLocaleLowerCase("ru-RU")
      matchingIds = candidateIds.filter((id) => {
        const product = candidatesById.get(id)
        return product ? `${product.name} ${product.ingredients ?? ""}`.toLocaleLowerCase("ru-RU").includes(searchTerm) : false
      })
      resultTotal = matchingIds.length
    }

    const pageIds = matchingIds.slice((page - 1) * pageSize, page * pageSize)
    const pageProducts = pageIds.length
      ? await prisma.product.findMany({ where: { id: { in: pageIds } }, include: productInclude })
      : []
    const productsById = new Map(pageProducts.map((product) => [product.id, product]))
    const orderedProducts = pageIds.flatMap((id) => {
      const product = productsById.get(id)
      return product ? [product] : []
    })

    return {
      databaseReady: true,
      products: orderedProducts.map(serializeProduct),
      categories: categories.map(serializeCategory),
      total: resultTotal,
      page,
      pageSize,
    }
  } catch (error) {
    // Пишем ошибку в журнал
    await logAppEvent({ level: "ERROR", category: "database", event: "store.catalog_load_failed", message: "Store catalog could not be loaded.", route: "store.catalog", metadata: { errorType: error instanceof Error ? error.name : "UnknownError" } })
    // Возвращаем пустой каталог
    return empty
  }
}

// Кэшированная версия каталога
const getCachedCatalog = unstable_cache(getCatalogUncached, ["nami-catalog-v2"], storefrontCacheOptions)

// Публичная функция каталога: кэш используется только при настроенной базе
export async function getCatalog(options: Parameters<typeof getCatalogUncached>[0] = {}) {
  // Выбираем кэшированную или обычную версию
  return isDatabaseConfigured() ? getCachedCatalog(options) : getCatalogUncached(options)
}

// Получение товаров по флагу (популярное, новинки, акции) без кэша
const getProductsByFlagUncached = async (flag: "isPopular" | "isNew" | "isPromotion", take = 4) => {
  // Без базы товаров нет
  if (!isDatabaseConfigured()) return { databaseReady: false, products: [] as ProductCardData[] }
  // Защищаемся от ошибок базы
  try {
    // Читаем товары с нужным флагом
    const rows = await prisma.product.findMany({
      // Только доступные товары активных категорий
      where: { status: "ACTIVE", [flag]: true, category: { isActive: true } },
      include: productInclude,
      orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }],
      // Не более 12 товаров
      take: Math.min(12, take),
    })
    // Возвращаем подготовленные данные
    return { databaseReady: true, products: rows.map(serializeProduct) }
  } catch (error) {
    // Пишем ошибку в журнал
    await logAppEvent({ level: "ERROR", category: "database", event: "store.featured_load_failed", message: "Featured products could not be loaded.", route: "store.home", metadata: { errorType: error instanceof Error ? error.name : "UnknownError" } })
    // Возвращаем пустой список
    return { databaseReady: false, products: [] as ProductCardData[] }
  }
}

// Кэшированная версия выборки по флагу
export const getProductsByFlag = unstable_cache(getProductsByFlagUncached, ["nami-featured-products-v1"], storefrontCacheOptions)

// Получение товара по слагу (кэшируется)
export const getProductBySlug = unstable_cache(async (slug: string) => {
  // Без базы товара нет
  if (!isDatabaseConfigured()) return { databaseReady: false, product: null as ProductCardData | null }
  // Защищаемся от ошибок базы
  try {
    // Ищем доступный товар активной категории
    const product = await prisma.product.findFirst({
      where: { slug, status: { in: ["ACTIVE", "OUT_OF_STOCK"] }, category: { isActive: true } },
      include: productInclude,
    })
    // Возвращаем товар или null
    return { databaseReady: true, product: product ? serializeProduct(product) : null }
  } catch (error) {
    // Пишем ошибку в журнал
    await logAppEvent({ level: "ERROR", category: "database", event: "store.product_load_failed", message: "Product details could not be loaded.", route: "store.product", metadata: { errorType: error instanceof Error ? error.name : "UnknownError" } })
    // Возвращаем «не найдено»
    return { databaseReady: false, product: null as ProductCardData | null }
  }
}, ["nami-product-v1"], storefrontCacheOptions)

// Получение категории вместе с её товарами (кэшируется)
export const getCategoryBySlug = unstable_cache(async (slug: string) => {
  // Без базы данных нет
  if (!isDatabaseConfigured()) return { databaseReady: false, category: null, products: [] as ProductCardData[] }
  // Защищаемся от ошибок базы
  try {
    const [category, savedSettings] = await Promise.all([
      prisma.category.findFirst({ where: { slug, isActive: true } }),
      prisma.menuDisplaySettings.findUnique({ where: { id: "default" }, select: { categoryOrder: true, categorySorts: true, globalSort: true } }),
    ])
    // Если категории нет — возвращаем пустой результат
    if (!category) return { databaseReady: true, category: null, products: [] as ProductCardData[] }
    const menuSettings = parseMenuDisplaySettings(savedSettings)
    const sort = menuSettings.globalSort === "categories" ? menuSettings.categorySorts[category.id] ?? "newest" : menuSettings.globalSort
    // Загружаем товары категории в настроенном порядке
    const products = await prisma.product.findMany({
      where: { categoryId: category.id, status: { in: ["ACTIVE", "OUT_OF_STOCK"] } },
      include: productInclude,
      orderBy: getMenuProductOrderBy(sort),
    })
    // Возвращаем категорию и товары
    return { databaseReady: true, category: serializeCategory(category), products: products.map(serializeProduct) }
  } catch (error) {
    // Пишем ошибку в журнал
    await logAppEvent({ level: "ERROR", category: "database", event: "store.category_load_failed", message: "Store category page could not be loaded.", route: "store.category", metadata: { errorType: error instanceof Error ? error.name : "UnknownError" } })
    // Возвращаем пустой результат
    return { databaseReady: false, category: null, products: [] as ProductCardData[] }
  }
}, ["nami-category-v1"], storefrontCacheOptions)

// Публичные данные информационной страницы (о нас, доставка, оплата и т. д.)
export type PublicInfoPage = { id: string; slug: string; title: string; content: string; sortOrder: number; showInFooter: boolean }

// Страницы, которые показываются в футере (кэшируется)
export const getFooterInfoPages = unstable_cache(async (): Promise<Pick<PublicInfoPage, "slug" | "title">[]> => {
  // Без базы страниц нет
  if (!isDatabaseConfigured()) return []
  // Защищаемся от ошибок базы
  try {
    // Берём опубликованные страницы, помеченные для футера
    return await prisma.infoPage.findMany({
      where: { isPublished: true, showInFooter: true },
      orderBy: [{ sortOrder: "asc" }, { title: "asc" }],
      select: { slug: true, title: true },
    })
  } catch (error) {
    // Пишем ошибку в журнал
    await logAppEvent({ level: "ERROR", category: "database", event: "store.info_pages_load_failed", message: "Footer pages could not be loaded.", route: "store.footer", metadata: { errorType: error instanceof Error ? error.name : "UnknownError" } })
    // Возвращаем пустой список
    return []
  }
}, ["nami-footer-info-pages-v1"], storefrontCacheOptions)

// Получение информационной страницы по слагу (кэшируется)
export const getInfoPageBySlug = unstable_cache(async (slug: string): Promise<PublicInfoPage | null> => {
  // Без базы страниц нет
  if (!isDatabaseConfigured()) return null
  // Защищаемся от ошибок базы
  try {
    // Ищем опубликованную страницу
    return await prisma.infoPage.findFirst({
      where: { slug, isPublished: true },
      select: { id: true, slug: true, title: true, content: true, sortOrder: true, showInFooter: true },
    })
  } catch (error) {
    // Пишем ошибку в журнал
    await logAppEvent({ level: "ERROR", category: "database", event: "store.info_page_load_failed", message: "Information page could not be loaded.", route: "store.info-page", metadata: { errorType: error instanceof Error ? error.name : "UnknownError" } })
    // Возвращаем «не найдено»
    return null
  }
}, ["nami-info-page-v1"], storefrontCacheOptions)

// Получение товаров по списку идентификаторов (для избранного и недавно просмотренных)
export const getPublicProductsByIds = unstable_cache(async (ids: string[]) => {
  // Без базы или без идентификаторов возвращаем пустой список
  if (!isDatabaseConfigured() || ids.length === 0) return { databaseReady: isDatabaseConfigured(), products: [] as ProductCardData[] }
  // Защищаемся от ошибок базы
  try {
    // Ищем доступные товары из списка
    const rows = await prisma.product.findMany({
      where: { id: { in: ids }, status: { in: ["ACTIVE", "OUT_OF_STOCK"] }, category: { isActive: true } },
      include: productInclude,
      orderBy: { sortOrder: "asc" },
    })
    // Возвращаем подготовленные данные
    return { databaseReady: true, products: rows.map(serializeProduct) }
  } catch (error) {
    // Пишем ошибку в журнал
    await logAppEvent({ level: "ERROR", category: "database", event: "store.requested_products_load_failed", message: "Requested products could not be loaded.", route: "store.products", metadata: { errorType: error instanceof Error ? error.name : "UnknownError" } })
    // Возвращаем пустой список
    return { databaseReady: false, products: [] as ProductCardData[] }
  }
}, ["nami-products-by-ids-v1"], storefrontCacheOptions)
