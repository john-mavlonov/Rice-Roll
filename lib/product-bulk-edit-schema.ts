import { z } from "zod"

const uuidSchema = z.string().uuid()
const productTagSchema = z.enum(["isNew", "isPopular", "isPromotion"])
const productStatusSchema = z.enum(["ACTIVE", "OUT_OF_STOCK", "HIDDEN"])

function uniqueValues(values: string[], context: z.RefinementCtx) {
  if (new Set(values).size !== values.length) {
    context.addIssue({ code: "custom", message: "Повторяющиеся значения не допускаются." })
  }
}

const priceFilterSchema = z.string().trim().max(11, "Цена не должна превышать 8 цифр и 2 знака после запятой.").refine(
  (value) => value === "" || (/^\d{1,8}(?:[.,]\d{1,2})?$/.test(value) && Number(value.replace(",", ".")) <= 99_999_999.99),
  "Укажите цену до 99 999 999,99 ₽.",
)

export const productBulkFiltersSchema = z.object({
  query: z.string().trim().max(100, "Поиск не должен превышать 100 символов.").default(""),
  categoryIds: z.array(uuidSchema).max(100, "Можно выбрать не более 100 категорий.").superRefine(uniqueValues).default([]),
  tags: z.array(productTagSchema).max(3).superRefine(uniqueValues).default([]),
  status: z.enum(["ALL", "ACTIVE", "OUT_OF_STOCK", "HIDDEN"]).default("ALL"),
  minPrice: priceFilterSchema.default(""),
  maxPrice: priceFilterSchema.default(""),
}).strict().superRefine((filters, context) => {
  if (filters.minPrice && filters.maxPrice && Number(filters.minPrice.replace(",", ".")) > Number(filters.maxPrice.replace(",", "."))) {
    context.addIssue({ code: "custom", path: ["maxPrice"], message: "Максимальная цена не может быть меньше минимальной." })
  }
})

export type ProductBulkFilters = z.infer<typeof productBulkFiltersSchema>

export const EMPTY_PRODUCT_BULK_FILTERS: ProductBulkFilters = {
  query: "",
  categoryIds: [],
  tags: [],
  status: "ALL",
  minPrice: "",
  maxPrice: "",
}

const expectedCountSchema = z.number().int().min(1).max(10_000_000)
const selectedIdsSchema = z.array(uuidSchema).min(1).max(500).superRefine(uniqueValues)
const excludedIdsSchema = z.array(uuidSchema).max(500).superRefine(uniqueValues)

export const productBulkSelectionSchema = z.discriminatedUnion("mode", [
  z.object({
    mode: z.literal("ids"),
    ids: selectedIdsSchema,
    expectedCount: expectedCountSchema,
  }).strict(),
  z.object({
    mode: z.literal("filtered"),
    filters: productBulkFiltersSchema,
    excludedIds: excludedIdsSchema,
    expectedCount: expectedCountSchema,
  }).strict(),
])

export type ProductBulkSelection = z.infer<typeof productBulkSelectionSchema>

const moneyValueSchema = z.string().trim().regex(/^\d{1,8}(?:[.,]\d{1,2})?$/, "Укажите сумму до 8 цифр и 2 знаков после запятой.").refine((value) => Number(value.replace(",", ".")) <= 99_999_999.99, "Сумма превышает допустимый предел.")
const positiveMoneyValueSchema = moneyValueSchema.refine((value) => Number(value.replace(",", ".")) > 0, "Сумма должна быть больше нуля.")
const percentageValueSchema = z.string().trim().regex(/^\d{1,4}(?:[.,]\d{1,2})?$/, "Укажите процент до 4 цифр и 2 знаков после запятой.").refine((value) => Number(value.replace(",", ".")) > 0 && Number(value.replace(",", ".")) <= 10_000, "Процент должен быть больше нуля и не превышать 10 000.")
const decreasePercentageSchema = percentageValueSchema.refine((value) => Number(value.replace(",", ".")) < 100, "Снижение цены должно быть меньше 100%.")

const priceOperationOptions = [
  z.object({ mode: z.literal("set"), value: positiveMoneyValueSchema }).strict(),
  z.object({ mode: z.literal("increase"), value: positiveMoneyValueSchema }).strict(),
  z.object({ mode: z.literal("decrease"), value: positiveMoneyValueSchema }).strict(),
  z.object({ mode: z.literal("increasePercent"), value: percentageValueSchema }).strict(),
  z.object({ mode: z.literal("decreasePercent"), value: decreasePercentageSchema }).strict(),
] as const

export const productBulkPriceOperationSchema = z.discriminatedUnion("mode", priceOperationOptions)
export const productBulkOldPriceOperationSchema = z.discriminatedUnion("mode", [
  ...priceOperationOptions,
  z.object({ mode: z.literal("clear") }).strict(),
])

export type ProductBulkPriceOperation = z.infer<typeof productBulkPriceOperationSchema>
export type ProductBulkOldPriceOperation = z.infer<typeof productBulkOldPriceOperationSchema>

const productBulkTagsChangeSchema = z.object({
  isNew: z.boolean().optional(),
  isPopular: z.boolean().optional(),
  isPromotion: z.boolean().optional(),
}).strict().refine((value) => Object.keys(value).length > 0, "Выберите хотя бы одну метку.")

export const productBulkChangesSchema = z.object({
  name: z.string().trim().min(2, "Название должно содержать не менее 2 символов.").max(120, "Название не должно превышать 120 символов.").optional(),
  shortDescription: z.string().trim().max(240, "Краткое описание не должно превышать 240 символов.").optional(),
  description: z.string().trim().min(5, "Полное описание должно содержать не менее 5 символов.").max(5000, "Полное описание не должно превышать 5000 символов.").optional(),
  categoryId: uuidSchema.optional(),
  status: productStatusSchema.optional(),
  tags: productBulkTagsChangeSchema.optional(),
  price: productBulkPriceOperationSchema.optional(),
  oldPrice: productBulkOldPriceOperationSchema.optional(),
  weightGrams: z.number().int().min(1, "Вес должен быть больше нуля.").max(100_000, "Вес не должен превышать 100 000 г.").nullable().optional(),
  ingredients: z.string().trim().max(2000, "Состав не должен превышать 2000 символов.").optional(),
}).strict().superRefine((value, context) => {
  if (Object.keys(value).length === 0) {
    context.addIssue({ code: "custom", message: "Выберите хотя бы одно поле для изменения." })
  }
})

export type ProductBulkChanges = z.infer<typeof productBulkChangesSchema>

export const productBulkUpdateRequestSchema = z.object({
  selection: productBulkSelectionSchema,
  changes: productBulkChangesSchema,
}).strict()

export type ProductBulkUpdateRequest = z.infer<typeof productBulkUpdateRequestSchema>
