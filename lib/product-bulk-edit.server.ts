import "server-only"

import { Prisma } from "@prisma/client"
import { prisma } from "@/lib/db"
import type {
  ProductBulkChanges,
  ProductBulkFilters,
  ProductBulkOldPriceOperation,
  ProductBulkPriceOperation,
  ProductBulkSelection,
} from "@/lib/product-bulk-edit-schema"

const PAGE_SIZE = 50
const MAX_MONEY = 99_999_999.99
const cyrillicUpper = Array.from("АБВГДЕЁЖЗИЙКЛМНОПРСТУФХЦЧШЩЪЫЬЭЮЯ")
const cyrillicLower = cyrillicUpper.map((letter) => letter.toLocaleLowerCase("ru-RU"))

export type ProductBulkRow = {
  id: string
  name: string
  categoryId: string
  categoryName: string
  status: "ACTIVE" | "OUT_OF_STOCK" | "HIDDEN"
  isNew: boolean
  isPopular: boolean
  isPromotion: boolean
  price: string
  oldPrice: string | null
  weightGrams: number | null
}

export type ProductBulkPage = {
  products: ProductBulkRow[]
  total: number
  page: number
  pageCount: number
}

function column(alias: "p" | null, name: string) {
  return Prisma.raw(alias ? `"${alias}"."${name}"` : `"${name}"`)
}

type SearchableProductField = "name" | "shortDescription" | "description" | "ingredients"

function lowerTextExpression(alias: "p" | null, field: SearchableProductField) {
  let expression = Prisma.sql`LOWER(${column(alias, field)})`
  for (let index = 0; index < cyrillicUpper.length; index += 1) {
    expression = Prisma.sql`REPLACE(${expression}, ${cyrillicUpper[index]}, ${cyrillicLower[index]})`
  }
  return expression
}

function escapeLike(value: string) {
  return value.replace(/[\\%_]/g, "\\$&")
}

function buildFilterWhere(filters: ProductBulkFilters, alias: "p" | null): Prisma.Sql {
  const conditions: Prisma.Sql[] = []

  if (filters.categoryIds.length) {
    conditions.push(Prisma.sql`${column(alias, "categoryId")} IN (${Prisma.join(filters.categoryIds)})`)
  }

  if (filters.status !== "ALL") {
    conditions.push(Prisma.sql`${column(alias, "status")} = ${filters.status}`)
  }

  for (const tag of filters.tags) {
    conditions.push(Prisma.sql`${column(alias, tag)} = 1`)
  }

  if (filters.minPrice) {
    conditions.push(Prisma.sql`${column(alias, "price")} >= CAST(${filters.minPrice.replace(",", ".")} AS NUMERIC)`)
  }
  if (filters.maxPrice) {
    conditions.push(Prisma.sql`${column(alias, "price")} <= CAST(${filters.maxPrice.replace(",", ".")} AS NUMERIC)`)
  }

  if (filters.query) {
    const query = escapeLike(filters.query.toLocaleLowerCase("ru-RU"))
    const pattern = `%${query}%`
    const fields: SearchableProductField[] = ["name", "shortDescription", "description", "ingredients"]
    const searchConditions = fields.map((field) => Prisma.sql`${lowerTextExpression(alias, field)} LIKE ${pattern} ESCAPE '\\'`)
    conditions.push(Prisma.sql`(${Prisma.join(searchConditions, " OR ")})`)
  }

  return conditions.length ? Prisma.sql`(${Prisma.join(conditions, " AND ")})` : Prisma.sql`1 = 1`
}

function buildSelectionWhere(selection: ProductBulkSelection): Prisma.Sql {
  if (selection.mode === "ids") {
    return Prisma.sql`${column(null, "id")} IN (${Prisma.join(selection.ids)})`
  }

  const conditions = [buildFilterWhere(selection.filters, null)]
  if (selection.excludedIds.length) {
    conditions.push(Prisma.sql`${column(null, "id")} NOT IN (${Prisma.join(selection.excludedIds)})`)
  }
  return Prisma.sql`(${Prisma.join(conditions, " AND ")})`
}

export async function getProductBulkCategories() {
  return prisma.category.findMany({
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    select: { id: true, name: true, isActive: true },
  })
}

export async function getProductBulkPage(filters: ProductBulkFilters, requestedPage: number): Promise<ProductBulkPage> {
  const where = buildFilterWhere(filters, "p")
  const countRows = await prisma.$queryRaw<Array<{ count: bigint | number }>>(Prisma.sql`
    SELECT COUNT(*) AS "count"
    FROM "Product" AS p
    WHERE ${where}
  `)
  const total = Number(countRows[0]?.count ?? 0)
  const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE))
  const page = Math.min(Math.max(1, requestedPage), pageCount)
  const offset = (page - 1) * PAGE_SIZE
  const rows = await prisma.$queryRaw<Array<{
    id: string
    name: string
    categoryId: string
    categoryName: string
    status: ProductBulkRow["status"]
    isNew: boolean | number
    isPopular: boolean | number
    isPromotion: boolean | number
    price: string
    oldPrice: string | null
    weightGrams: number | null
  }>>(Prisma.sql`
    SELECT
      p."id",
      p."name",
      p."categoryId",
      c."name" AS "categoryName",
      p."status",
      p."isNew",
      p."isPopular",
      p."isPromotion",
      CAST(p."price" AS TEXT) AS "price",
      CASE WHEN p."oldPrice" IS NULL THEN NULL ELSE CAST(p."oldPrice" AS TEXT) END AS "oldPrice",
      p."weightGrams"
    FROM "Product" AS p
    INNER JOIN "Category" AS c ON c."id" = p."categoryId"
    WHERE ${where}
    ORDER BY p."createdAt" DESC, p."id" ASC
    LIMIT ${PAGE_SIZE} OFFSET ${offset}
  `)

  return {
    products: rows.map((row) => ({
      ...row,
      isNew: Boolean(row.isNew),
      isPopular: Boolean(row.isPopular),
      isPromotion: Boolean(row.isPromotion),
    })),
    total,
    page,
    pageCount,
  }
}

export class ProductBulkUpdateError extends Error {
  constructor(message: string, readonly status = 400) {
    super(message)
    this.name = "ProductBulkUpdateError"
  }
}

function normalizeMoney(value: string) {
  return value.replace(",", ".")
}

function moneyExpression(columnName: "price" | "oldPrice", operation: ProductBulkPriceOperation | ProductBulkOldPriceOperation): Prisma.Sql {
  const target = column(null, columnName)
  if (operation.mode === "clear") return Prisma.sql`NULL`

  const value = normalizeMoney(operation.value)
  if (operation.mode === "set") return Prisma.sql`CAST(${value} AS NUMERIC)`
  if (operation.mode === "increase") return Prisma.sql`ROUND(${target} + CAST(${value} AS NUMERIC), 2)`
  if (operation.mode === "decrease") return Prisma.sql`ROUND(${target} - CAST(${value} AS NUMERIC), 2)`
  if (operation.mode === "increasePercent") return Prisma.sql`ROUND(${target} * (1 + CAST(${value} AS REAL) / 100), 2)`
  return Prisma.sql`ROUND(${target} * (1 - CAST(${value} AS REAL) / 100), 2)`
}

function sqlCount(value: bigint | number | null) {
  return Number(value ?? 0)
}

export async function applyProductBulkChanges(selection: ProductBulkSelection, changes: ProductBulkChanges) {
  return prisma.$transaction(async (transaction) => {
    const where = buildSelectionWhere(selection)
    const countRows = await transaction.$queryRaw<Array<{ count: bigint | number }>>(Prisma.sql`
      SELECT COUNT(*) AS "count" FROM "Product" WHERE ${where}
    `)
    const matchedCount = sqlCount(countRows[0]?.count ?? 0)

    if (matchedCount !== selection.expectedCount) {
      throw new ProductBulkUpdateError(
        `Количество подходящих товаров изменилось: было выбрано ${selection.expectedCount}, сейчас найдено ${matchedCount}. Обновите список и подтвердите изменения повторно.`,
        409
      )
    }
    if (matchedCount === 0) throw new ProductBulkUpdateError("Нет товаров для обновления.", 409)

    if (changes.categoryId) {
      const category = await transaction.category.findUnique({ where: { id: changes.categoryId }, select: { id: true } })
      if (!category) throw new ProductBulkUpdateError("Выбранная категория больше не существует. Обновите страницу.", 409)
    }

    if (changes.price || changes.oldPrice) {
      const effectivePrice = changes.price ? moneyExpression("price", changes.price) : column(null, "price")
      const effectiveOldPrice = changes.oldPrice ? moneyExpression("oldPrice", changes.oldPrice) : column(null, "oldPrice")
      const checks = await transaction.$queryRaw<Array<{
        priceNegative: bigint | number | null
        oldPriceNegative: bigint | number | null
        priceTooHigh: bigint | number | null
        oldPriceTooHigh: bigint | number | null
        invalidDiscount: bigint | number | null
      }>>(Prisma.sql`
        SELECT
          SUM(CASE WHEN (${effectivePrice}) < 0 THEN 1 ELSE 0 END) AS "priceNegative",
          SUM(CASE WHEN (${effectiveOldPrice}) IS NOT NULL AND (${effectiveOldPrice}) < 0 THEN 1 ELSE 0 END) AS "oldPriceNegative",
          SUM(CASE WHEN (${effectivePrice}) > ${MAX_MONEY} THEN 1 ELSE 0 END) AS "priceTooHigh",
          SUM(CASE WHEN (${effectiveOldPrice}) IS NOT NULL AND (${effectiveOldPrice}) > ${MAX_MONEY} THEN 1 ELSE 0 END) AS "oldPriceTooHigh",
          SUM(CASE WHEN (${effectiveOldPrice}) IS NOT NULL AND (${effectiveOldPrice}) <= (${effectivePrice}) THEN 1 ELSE 0 END) AS "invalidDiscount"
        FROM "Product"
        WHERE ${where}
      `)
      const check = checks[0]
      if (sqlCount(check?.priceNegative ?? 0) > 0 || sqlCount(check?.oldPriceNegative ?? 0) > 0) {
        throw new ProductBulkUpdateError("Уменьшение приведёт к отрицательной цене у одного или нескольких товаров. Изменения не применены.")
      }
      if (sqlCount(check?.priceTooHigh ?? 0) > 0 || sqlCount(check?.oldPriceTooHigh ?? 0) > 0) {
        throw new ProductBulkUpdateError("После операции цена одного или нескольких товаров превысит допустимый предел 99 999 999,99 ₽.")
      }
      if (sqlCount(check?.invalidDiscount ?? 0) > 0) {
        throw new ProductBulkUpdateError("Старая цена должна оставаться выше новой. Изменения не применены.")
      }
    }

    const assignments: Prisma.Sql[] = []
    if (changes.name !== undefined) assignments.push(Prisma.sql`"name" = ${changes.name}`)
    if (changes.shortDescription !== undefined) assignments.push(Prisma.sql`"shortDescription" = ${changes.shortDescription || null}`)
    if (changes.description !== undefined) assignments.push(Prisma.sql`"description" = ${changes.description}`)
    if (changes.categoryId !== undefined) assignments.push(Prisma.sql`"categoryId" = ${changes.categoryId}`)
    if (changes.status !== undefined) assignments.push(Prisma.sql`"status" = ${changes.status}`)
    if (changes.weightGrams !== undefined) assignments.push(Prisma.sql`"weightGrams" = ${changes.weightGrams}`)
    if (changes.ingredients !== undefined) assignments.push(Prisma.sql`"ingredients" = ${changes.ingredients || null}`)

    if (changes.tags) {
      for (const tag of ["isNew", "isPopular", "isPromotion"] as const) {
        const enabled = changes.tags[tag]
        if (enabled !== undefined) assignments.push(Prisma.sql`${column(null, tag)} = ${enabled}`)
      }
    }

    if (changes.price) assignments.push(Prisma.sql`"price" = ${moneyExpression("price", changes.price)}`)
    if (changes.oldPrice) assignments.push(Prisma.sql`"oldPrice" = ${moneyExpression("oldPrice", changes.oldPrice)}`)
    assignments.push(Prisma.sql`"updatedAt" = CURRENT_TIMESTAMP`)

    const updatedCount = await transaction.$executeRaw(Prisma.sql`
      UPDATE "Product"
      SET ${Prisma.join(assignments, ", ")}
      WHERE ${where}
    `)

    if (updatedCount !== matchedCount) {
      throw new ProductBulkUpdateError("Состав выбранных товаров изменился во время операции. Изменения отменены.", 409)
    }

    return { updatedCount }
  }, { maxWait: 5_000, timeout: 30_000 })
}
