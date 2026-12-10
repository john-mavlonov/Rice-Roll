import assert from "node:assert/strict"
import test from "node:test"
import { priceCart } from "../lib/delivery"
import { parseMenuDisplaySettings } from "../lib/menu-display-order"
import { parseMaxJson } from "../lib/max-bot"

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
