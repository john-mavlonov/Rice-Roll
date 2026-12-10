import assert from "node:assert/strict"
import test from "node:test"
import { priceCart } from "../lib/delivery"
import { parseMenuDisplaySettings } from "../lib/menu-display-order"
import { parseMaxJson } from "../lib/max-bot"
import { productImageListSchema } from "../lib/schemas"
import { DEFAULT_TELEGRAM_ORDER_TEMPLATE, getUnknownTelegramTemplateVariables, previewValues, renderTelegramOrderTemplate } from "../lib/telegram-template"

test("pickup discount rounds once over eligible lines and preserves the subtotal", () => {
  const lines = [
    { price: "500", quantity: 2, excludeFromPickupDiscount: false },
    { price: "300", quantity: 1, excludeFromPickupDiscount: true },
  ]
  assert.deepEqual(priceCart(lines, 10), { subtotalCents: 130000, discountCents: 10000 })
  assert.equal(priceCart(lines.map(line => ({ ...line, excludeFromPickupDiscount: true })), 10).discountCents, 0)
  assert.equal(priceCart([{ price: "0.05", quantity: 2, excludeFromPickupDiscount: false }], 10).discountCents, 1)
})

test("legacy rating falls back without changing category order or other sorts", () => {
  const settings = parseMenuDisplaySettings({ categoryOrder: '["a","b"]', categorySorts: '{"a":"rating","b":"orders"}', globalSort: "rating" })
  assert.deepEqual(settings, { categoryOrder: ["a","b"], categorySorts: { b: "orders" }, globalSort: "newest" })
})

test("MAX group IDs and event cursors retain their signed int64 precision", () => {
  assert.deepEqual(parseMaxJson('{"chat_id":-900719925474099312,"marker":9223372036854775807}'),
    { chat_id: "-900719925474099312", marker: "9223372036854775807" })
})


test("default order template only contains supported variables", () => {
  assert.deepEqual(getUnknownTelegramTemplateVariables(DEFAULT_TELEGRAM_ORDER_TEMPLATE), [])
})

test("order template validates case-insensitive tags and catches malformed or unknown tags", () => {
  assert.deepEqual(getUnknownTelegramTemplateVariables("{order_number} {Order_Number} {unknown} {bad-tag}"), ["unknown", "bad-tag"])
  assert.equal(renderTelegramOrderTemplate("Заказ {ORDER_NUMBER}: {missing}", { ...previewValues, order_number: "RR-001" }), "Заказ RR-001: —")
})

test("product image gallery supports deleting all photos and validates safe unique images", () => {
  assert.equal(productImageListSchema.safeParse([]).success, true)
  assert.equal(productImageListSchema.safeParse([{ url: "/uploads/a.webp", alt: "Фото" }]).success, true)
  assert.equal(productImageListSchema.safeParse([{ url: "/uploads/../secret.webp", alt: "Фото" }]).success, false)
  assert.equal(productImageListSchema.safeParse([{ url: "/uploads/a.webp", alt: "Фото" }, { url: "/uploads/a.webp", alt: "Дубликат" }]).success, false)
  assert.equal(productImageListSchema.safeParse(Array.from({ length: 9 }, (_, i) => ({ url: `/uploads/${i}.webp`, alt: `Фото ${i}` }))).success, false)
})
