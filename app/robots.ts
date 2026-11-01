// Тип файла robots.txt в Next.js
import type { MetadataRoute } from "next"

// Адрес сайта без завершающего слэша
const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/$/, "")

// Генерирует /robots.txt для поисковых роботов
export default function robots(): MetadataRoute.Robots {
  // Возвращаем правила
  return {
    // Правила для всех роботов
    rules: {
      // Для любого робота
      userAgent: "*",
      // Разрешаем сайт целиком
      allow: "/",
      // Закрываем админку и API от индексации
      disallow: ["/admin", "/api/"],
    },
    // Ссылка на карту сайта
    sitemap: `${siteUrl}/sitemap.xml`,
  }
}
