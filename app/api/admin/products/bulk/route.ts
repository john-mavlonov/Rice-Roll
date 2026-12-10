import { NextResponse } from "next/server"
import { revalidatePath, revalidateTag } from "next/cache"
import { requireAdmin } from "@/lib/admin-auth"
import { logAppEvent } from "@/lib/app-logger"
import { consumeRateLimit, getClientAddress } from "@/lib/rate-limit"
import { applyProductBulkChanges, getProductBulkPage, ProductBulkUpdateError } from "@/lib/product-bulk-edit.server"
import { productBulkFiltersSchema, productBulkUpdateRequestSchema } from "@/lib/product-bulk-edit-schema"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

function json(body: unknown, status = 200) {
  return NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } })
}

async function authenticateAdmin() {
  try {
    await requireAdmin()
    return true
  } catch {
    return false
  }
}

function checkRateLimit(request: Request, scope: string, max: number) {
  const result = consumeRateLimit(`product-bulk-${scope}:${getClientAddress(request.headers)}`, max, 60_000)
  return result.allowed
}

export async function GET(request: Request) {
  if (!(await authenticateAdmin())) return json({ error: "Требуется вход администратора." }, 401)
  if (!checkRateLimit(request, "list", 120)) return json({ error: "Слишком много запросов. Повторите позже." }, 429)

  const searchParams = new URL(request.url).searchParams
  const filters = productBulkFiltersSchema.safeParse({
    query: searchParams.get("q") ?? "",
    categoryIds: searchParams.getAll("category"),
    tags: searchParams.getAll("tag"),
    status: searchParams.get("status") ?? "ALL",
    minPrice: searchParams.get("minPrice") ?? "",
    maxPrice: searchParams.get("maxPrice") ?? "",
  })
  const pageValue = Number.parseInt(searchParams.get("page") ?? "1", 10)
  const page = Number.isSafeInteger(pageValue) && pageValue > 0 ? Math.min(pageValue, 1_000_000) : 1

  if (!filters.success) return json({ error: "Проверьте значения фильтров." }, 400)

  try {
    return json(await getProductBulkPage(filters.data, page))
  } catch {
    await logAppEvent({ level: "ERROR", category: "admin", event: "products.bulk_filter_failed", message: "Bulk product filtering failed.", route: "admin.products.bulk" }).catch(() => undefined)
    return json({ error: "Не удалось загрузить товары. Обновите страницу и попробуйте снова." }, 500)
  }
}

export async function POST(request: Request) {
  if (!(await authenticateAdmin())) return json({ error: "Требуется вход администратора." }, 401)
  if (!checkRateLimit(request, "update", 10)) return json({ error: "Слишком много операций. Повторите позже." }, 429)

  const contentLength = Number(request.headers.get("content-length") ?? "0")
  if (contentLength > 512_000) return json({ error: "Запрос слишком большой. Используйте выборку по фильтрам." }, 413)

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return json({ error: "Не удалось прочитать запрос. Проверьте данные и повторите попытку." }, 400)
  }

  const parsed = productBulkUpdateRequestSchema.safeParse(body)
  if (!parsed.success) {
    return json({ error: parsed.error.issues[0]?.message ?? "Проверьте выбранные поля и значения." }, 400)
  }

  try {
    const result = await applyProductBulkChanges(parsed.data.selection, parsed.data.changes)
    await logAppEvent({ level: "INFO", category: "admin", event: "products.bulk_updated", message: "Products updated in a single bulk transaction.", route: "admin.products.bulk", metadata: { updatedCount: result.updatedCount } }).catch(() => undefined)
    try {
      revalidateTag("nami-storefront", { expire: 0 })
      revalidatePath("/", "layout")
      revalidatePath("/catalog")
      revalidatePath("/admin", "layout")
    } catch {
      // Changes have already committed; cache invalidation must not report a failed update.
    }
    return json(result)
  } catch (error) {
    if (error instanceof ProductBulkUpdateError) return json({ error: error.message }, error.status)
    await logAppEvent({ level: "ERROR", category: "admin", event: "products.bulk_update_failed", message: "Bulk product update transaction failed and was rolled back.", route: "admin.products.bulk", metadata: { errorType: error instanceof Error ? error.name : "UnknownError" } }).catch(() => undefined)
    return json({ error: "Операция отменена: данные не изменены. Проверьте значения и повторите попытку." }, 500)
  }
}
