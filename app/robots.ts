// Тип файла robots.txt в Next.js
import type { MetadataRoute } from "next"
import { ADMIN_NOT_FOUND_SLUG, getAdminPath } from "@/lib/admin-path"

// Адрес сайта без завершающего слэша
const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/$/, "")

export const dynamic = "force-dynamic"

// Генерирует /robots.txt для поисковых роботов
export default async function robots(): Promise<MetadataRoute.Robots> {
  const adminPath = await getAdminPath()
  // Возвращаем правила
  return {
    // Правила для всех роботов
    rules: {
      // Для любого робота
      userAgent: "*",
      // Разрешаем сайт целиком
      allow: "/",
      // Закрываем админку и API от индексации
      disallow: ["/admin", adminPath, `/${ADMIN_NOT_FOUND_SLUG}`, "/api/"],
    },
    // Ссылка на карту сайта
    sitemap: `${siteUrl}/sitemap.xml`,
  }
}
