import "server-only"

import { createHash, createHmac, timingSafeEqual } from "node:crypto"
import { cookies } from "next/headers"
import type { NextResponse } from "next/server"
import { getCustomerDataCookieState } from "@/lib/customer-data-cookie"

const orderAccessCookiePrefix = "nami_order_access_"
const orderAccessMaxAge = 60 * 60 * 24 * 365

type OrderAccessRecord = { id: string; orderNumber: string; phone: string }

function accessSecret() {
  const secret = process.env.AUTH_SECRET?.trim()
  return secret && secret.length >= 32 ? secret : null
}

export function getOrderAccessCookieName(orderNumber: string) {
  const digest = createHash("sha256").update(orderNumber).digest("hex").slice(0, 24)
  return `${orderAccessCookiePrefix}${digest}`
}

function createOrderAccessToken(orderId: string) {
  const secret = accessSecret()
  if (!secret) return null

  return createHmac("sha256", secret).update(`nami-order-access:v1:${orderId}`).digest("base64url")
}

export function setOrderAccessCookie(response: NextResponse, orderNumber: string, orderId: string) {
  const token = createOrderAccessToken(orderId)
  if (!token) return

  response.cookies.set(getOrderAccessCookieName(orderNumber), token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: orderAccessMaxAge,
  })
}

function matchesToken(expectedToken: string | null, providedToken: string | undefined) {
  if (!expectedToken || !providedToken) return false

  const expected = Buffer.from(expectedToken)
  const provided = Buffer.from(providedToken)
  return expected.length === provided.length && timingSafeEqual(expected, provided)
}

function normalizePhone(phone: string | undefined) {
  const digits = phone?.replace(/\D/g, "") ?? ""
  return digits.length >= 10 ? digits : ""
}

export async function getOrderAccessVerifier() {
  const [cookieStore, customerData] = await Promise.all([cookies(), getCustomerDataCookieState()])
  const savedPhone = customerData.enabled ? normalizePhone(customerData.profile?.phone) : ""

  return {
    canAccess(order: OrderAccessRecord) {
      const token = cookieStore.get(getOrderAccessCookieName(order.orderNumber))?.value
      if (matchesToken(createOrderAccessToken(order.id), token)) return true

      const orderPhone = normalizePhone(order.phone)
      return Boolean(savedPhone && orderPhone && savedPhone === orderPhone)
    },
  }
}
