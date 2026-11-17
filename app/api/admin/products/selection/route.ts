import { NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { requireAdmin } from "@/lib/admin-auth"
import { consumeRateLimit, getClientAddress } from "@/lib/rate-limit"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

const pageSize = 20

type SelectionProduct = { id: string; name: string; categoryId: string }

function jsonResponse(body: { products: SelectionProduct[]; total: number; page: number; pageCount: number }, status = 200) {
  return NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } })
}

export async function GET(request: Request) {
  try {
    await requireAdmin()
  } catch {
    return NextResponse.json({ error: "Требуется вход администратора." }, { status: 401, headers: { "Cache-Control": "no-store" } })
  }

  const limit = consumeRateLimit(`product-selection:${getClientAddress(request.headers)}`, 120, 60_000)
  if (!limit.allowed) {
    return NextResponse.json({ error: "Слишком много запросов. Повторите позже." }, { status: 429, headers: { "Cache-Control": "no-store" } })
  }

  const searchParams = new URL(request.url).searchParams
  const query = searchParams.get("q")?.trim().slice(0, 100) ?? ""
  const parsedPage = Number.parseInt(searchParams.get("page") ?? "1", 10)
  const requestedPage = Number.isSafeInteger(parsedPage) && parsedPage > 0 ? Math.min(parsedPage, 1_000_000) : 1

  if (query) {
    const candidates = await prisma.product.findMany({
      orderBy: { name: "asc" },
      select: { id: true, name: true, categoryId: true },
    })
    const searchTerm = query.toLocaleLowerCase("ru-RU")
    const matching = candidates.filter((product) => product.name.toLocaleLowerCase("ru-RU").includes(searchTerm))
    const total = matching.length
    const pageCount = Math.max(1, Math.ceil(total / pageSize))
    const page = Math.min(requestedPage, pageCount)
    const products = matching.slice((page - 1) * pageSize, page * pageSize)
    return jsonResponse({ products, total, page, pageCount })
  }

  const total = await prisma.product.count()
  const pageCount = Math.max(1, Math.ceil(total / pageSize))
  const page = Math.min(requestedPage, pageCount)
  const products = await prisma.product.findMany({
    orderBy: { name: "asc" },
    skip: (page - 1) * pageSize,
    take: pageSize,
    select: { id: true, name: true, categoryId: true },
  })

  return jsonResponse({ products, total, page, pageCount })
}
