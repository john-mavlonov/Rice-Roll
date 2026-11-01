// Тип карты сайта в Next.js
import type { MetadataRoute } from "next"
// Клиент базы данных
import { prisma } from "@/lib/db"
// Проверка, что база настроена
import { isDatabaseConfigured } from "@/lib/db"

// Адрес сайта без завершающего слэша
const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/$/, "")

// Генерирует /sitemap.xml для поисковиков
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  // Постоянные страницы: главная и каталог
  const staticRoutes: MetadataRoute.Sitemap = [
    // Главная — самый высокий приоритет
    { url: siteUrl, changeFrequency: "daily", priority: 1 },
    // Каталог
    { url: `${siteUrl}/catalog`, changeFrequency: "daily", priority: 0.9 },
  ]

  // Без базы отдаём только постоянные страницы
  if (!isDatabaseConfigured()) return staticRoutes

  // Защищаемся от ошибок базы
  try {
    // Параллельно загружаем товары и категории
    const [products, categories] = await Promise.all([
      // Товары в продаже
      prisma.product.findMany({ where: { status: "ACTIVE" }, select: { slug: true, updatedAt: true } }),
      // Активные категории
      prisma.category.findMany({ where: { isActive: true }, select: { slug: true, updatedAt: true } }),
    ])

    // Собираем итоговый список адресов
    return [
      // Постоянные страницы
      ...staticRoutes,
      // Страницы категорий
      ...categories.map((category) => ({
        // Адрес категории
        url: `${siteUrl}/catalog/${category.slug}`,
        // Дата последнего изменения
        lastModified: category.updatedAt,
        // Как часто меняется
        changeFrequency: "weekly" as const,
        // Приоритет
        priority: 0.7,
      })),
      // Страницы товаров
      ...products.map((product) => ({
        // Адрес товара
        url: `${siteUrl}/product/${product.slug}`,
        // Дата последнего изменения
        lastModified: product.updatedAt,
        // Как часто меняется
        changeFrequency: "weekly" as const,
        // Приоритет
        priority: 0.8,
      })),
    ]
  } catch {
    // При ошибке базы отдаём хотя бы постоянные страницы
    return staticRoutes
  }
}
