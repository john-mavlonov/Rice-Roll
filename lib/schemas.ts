import { z } from "zod"

const uuid = z.string().uuid()

export const orderSchema = z.object({
  idempotencyKey: uuid,
  customerName: z.string().trim().min(2, "Укажите имя").max(100),
  phone: z.string().trim().min(10, "Укажите номер телефона").max(32).regex(/^[+\d][\d\s()\-]{8,30}$/, "Проверьте номер телефона"),
  fulfillment: z.enum(["DELIVERY", "PICKUP"]),
  paymentMethod: z.enum(["TRANSFER", "CASH"]),
  address: z.string().trim().max(400).optional().default(""),
  comment: z.string().trim().max(600).optional().default(""),
  website: z.string().max(0).optional().default(""),
  items: z.array(z.object({
    productId: uuid,
    quantity: z.number().int().min(1).max(50),
  }).strict()).min(1, "Корзина пуста").max(30),
}).superRefine((order, context) => {
  if (order.fulfillment === "DELIVERY" && order.address.length < 6) {
    context.addIssue({ code: "custom", path: ["address"], message: "Укажите адрес доставки" })
  }
  if (order.fulfillment === "DELIVERY" && order.paymentMethod !== "TRANSFER") {
    context.addIssue({ code: "custom", path: ["paymentMethod"], message: "Доставка оплачивается переводом" })
  }
})

export const productFormSchema = z.object({
  id: z.string().uuid().optional().or(z.literal("")),
  name: z.string().trim().min(2).max(120),
  shortDescription: z.string().trim().max(240).optional().default(""),
  description: z.string().trim().min(5).max(5000),
  ingredients: z.string().trim().max(2000).optional().default(""),
  weightGrams: z.string().optional().default(""),
  pieces: z.string().optional().default(""),
  price: z.string().regex(/^\d{1,8}(?:[.,]\d{1,2})?$/, "Введите цену до копеек"),
  oldPrice: z.string().optional().default(""),
  categoryId: uuid,
  status: z.enum(["ACTIVE", "OUT_OF_STOCK", "HIDDEN"]),
  isNew: z.string().optional().default(""),
  isPopular: z.string().optional().default(""),
  isPromotion: z.string().optional().default(""),
  images: z.string().optional().default("[]"),
})

export const categoryFormSchema = z.object({
  id: z.string().uuid().optional().or(z.literal("")),
  name: z.string().trim().min(2).max(80),
  description: z.string().trim().max(1000).optional().default(""),
  imageUrl: z.string().trim().max(500).optional().default(""),
  sortOrder: z.coerce.number().int().min(0).max(10000),
  isActive: z.string().optional().default(""),
})

export const loginSchema = z.object({
  email: z.string().trim().email().max(254),
  password: z.string().min(1).max(200),
})

export const addressQuerySchema = z.object({
  query: z.string().trim().min(3).max(200),
})

export const hexColorSchema = z.string().regex(/^#[0-9a-fA-F]{6}$/)
