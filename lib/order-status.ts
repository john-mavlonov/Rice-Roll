export const ORDER_STATUS_OPTIONS = [
  { value: "ACCEPTED", label: "Принят" },
  { value: "PREPARING", label: "Готовится" },
  { value: "READY_FOR_PICKUP", label: "Готов к выдаче" },
  { value: "OUT_FOR_DELIVERY", label: "Передан курьеру" },
  { value: "DELIVERED", label: "Получен" },
  { value: "CANCELLED", label: "Отменён" },
] as const

export type OrderStatusValue = (typeof ORDER_STATUS_OPTIONS)[number]["value"]
export type OrderFulfillmentValue = "DELIVERY" | "PICKUP"

export function getOrderStatusLabel(status: string) {
  return ORDER_STATUS_OPTIONS.find((option) => option.value === status)?.label ?? "Не указан"
}

export function getOrderStatusOptions(fulfillment: OrderFulfillmentValue) {
  return ORDER_STATUS_OPTIONS.filter(({ value }) => (
    value !== "READY_FOR_PICKUP" || fulfillment === "PICKUP"
  ) && (
    value !== "OUT_FOR_DELIVERY" || fulfillment === "DELIVERY"
  ))
}

export function isOrderStatusAllowed(fulfillment: OrderFulfillmentValue, status: string): status is OrderStatusValue {
  return getOrderStatusOptions(fulfillment).some((option) => option.value === status)
}
