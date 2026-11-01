// Хелпер для JSON-ответов
import { NextResponse } from "next/server"
// Функция загрузки товаров по списку идентификаторов
import { getPublicProductsByIds } from "@/lib/storefront"
// Проверка, что база настроена
import { isDatabaseConfigured } from "@/lib/db"

// Маршрут всегда выполняется заново, без кэша
export const dynamic = "force-dynamic"

// GET /api/products?ids=... — товары для избранного и недавно просмотренных
export async function GET(request: Request) {
  // Разбираем адрес запроса
  const url = new URL(request.url)
  // Строка идентификаторов через запятую
  const rawIds = url.searchParams.get("ids") ?? ""
  // Оставляем только корректные UUID, убираем дубликаты и ограничиваем 200 штуками
  const ids = [...new Set(rawIds.split(",").filter((id) => /^[0-9a-f-]{36}$/i.test(id)))].slice(0, 200)
  // Загружаем товары
  const result = await getPublicProductsByIds(ids)
  // Отвечаем JSON: 200 при успехе, 503 если база настроена, но недоступна
  return NextResponse.json(result, {
    // Код ответа
    status: result.databaseReady || !isDatabaseConfigured() ? 200 : 503,
    // Запрещаем кэшировать ответ
    headers: { "Cache-Control": "no-store" },
  })
}
