import type { PaymentSettings } from "@prisma/client"

export type CheckoutPaymentMethod = "TRANSFER" | "CASH"
export type PaymentFulfillment = "DELIVERY" | "PICKUP"

export type PaymentPluginSettings = Pick<PaymentSettings,
  "enabled" | "deliveryCashEnabled" | "deliveryTransferEnabled" | "pickupCashEnabled" | "pickupTransferEnabled"
>

export type PaymentInstructionData = Pick<PaymentSettings,
  "bankName" | "recipientName" | "transferPhone" | "transferCardNumber" | "transferDetails" | "instructions" | "qrCodeImage"
>

const defaultInstruction = "Оплата переводом после подтверждения заказа."

export function getAvailablePaymentMethods(settings: PaymentPluginSettings, fulfillment: PaymentFulfillment): CheckoutPaymentMethod[] {
  if (!settings.enabled) return fulfillment === "DELIVERY" ? ["TRANSFER"] : ["TRANSFER", "CASH"]

  if (fulfillment === "DELIVERY") {
    return [
      ...(settings.deliveryTransferEnabled ? ["TRANSFER" as const] : []),
      ...(settings.deliveryCashEnabled ? ["CASH" as const] : []),
    ]
  }

  return [
    ...(settings.pickupTransferEnabled ? ["TRANSFER" as const] : []),
    ...(settings.pickupCashEnabled ? ["CASH" as const] : []),
  ]
}

export function isPaymentMethodAvailable(settings: PaymentPluginSettings, fulfillment: PaymentFulfillment, method: CheckoutPaymentMethod) {
  return getAvailablePaymentMethods(settings, fulfillment).includes(method)
}

function sameCredential(left: string, right: string) {
  const normalizedLeft = left.trim().toLowerCase()
  const normalizedRight = right.trim().toLowerCase()
  if (normalizedLeft === normalizedRight) return true

  const leftDigits = left.replace(/\D/g, "")
  const rightDigits = right.replace(/\D/g, "")
  return leftDigits.length >= 7 && leftDigits === rightDigits
}

export function getPaymentInstructionEntries(payment: PaymentInstructionData) {
  const entries: Array<{ label: string; value: string; copyable: boolean }> = []
  const bankName = payment.bankName.trim()
  const recipientName = payment.recipientName.trim()
  const transferPhone = payment.transferPhone.trim()
  const transferCardNumber = payment.transferCardNumber.trim()
  const legacyDetails = payment.transferDetails.trim()

  if (bankName) entries.push({ label: "Банк", value: bankName, copyable: false })
  if (recipientName) entries.push({ label: "Получатель", value: recipientName, copyable: false })
  if (transferPhone) entries.push({ label: "Телефон для перевода", value: transferPhone, copyable: true })
  if (transferCardNumber) entries.push({ label: "Номер карты", value: transferCardNumber, copyable: true })
  if (legacyDetails && ![transferPhone, transferCardNumber].some((value) => value && sameCredential(legacyDetails, value))) {
    entries.push({ label: "Реквизиты", value: legacyDetails, copyable: true })
  }

  return entries
}

export function hasPaymentCredentials(payment: PaymentInstructionData) {
  return getPaymentInstructionEntries(payment).length > 0 || Boolean(payment.qrCodeImage?.trim())
}

export function hasPaymentInstructionContent(payment: PaymentInstructionData) {
  const instructions = payment.instructions.trim()
  const hasCustomInstruction = Boolean(instructions && instructions !== defaultInstruction)
  return hasPaymentCredentials(payment) || hasCustomInstruction
}
