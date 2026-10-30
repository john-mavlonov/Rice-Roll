"use client"

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react"
import { toast } from "sonner"
import type { ProductCardData } from "@/lib/storefront"
import { toCents } from "@/lib/format"

export type CartLine = {
  productId: string
  name: string
  slug: string
  imageUrl: string
  imageAlt: string
  price: string
  quantity: number
}

type CartContextValue = {
  items: CartLine[]
  itemCount: number
  subtotalCents: number
  isOpen: boolean
  isHydrated: boolean
  addItem: (product: ProductCardData, quantity?: number) => void
  updateQuantity: (productId: string, quantity: number) => void
  removeItem: (productId: string) => void
  replaceItems: (items: CartLine[]) => void
  clearCart: () => void
  openCart: () => void
  closeCart: () => void
}

const storageKey = "nami-cart-v1"
const CartContext = createContext<CartContextValue | null>(null)

function isCartLine(value: unknown): value is CartLine {
  if (!value || typeof value !== "object") return false
  const line = value as Partial<CartLine>
  return typeof line.productId === "string"
    && typeof line.name === "string"
    && typeof line.slug === "string"
    && typeof line.imageUrl === "string"
    && typeof line.imageAlt === "string"
    && typeof line.price === "string"
    && Number.isInteger(line.quantity)
    && (line.quantity ?? 0) > 0
    && Number.isFinite(Number(line.price))
}

function loadCart() {
  try {
    const parsed: unknown = JSON.parse(window.localStorage.getItem(storageKey) ?? "[]")
    return Array.isArray(parsed) ? parsed.filter(isCartLine).slice(0, 30) : []
  } catch {
    return []
  }
}

export function CartProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<CartLine[]>([])
  const [isHydrated, setIsHydrated] = useState(false)
  const [isOpen, setIsOpen] = useState(false)

  useEffect(() => {
    setItems(loadCart())
    setIsHydrated(true)
  }, [])

  useEffect(() => {
    if (!isHydrated) return
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(items))
    } catch {
      toast.error("Не удалось сохранить корзину на этом устройстве")
    }
  }, [items, isHydrated])

  const addItem = useCallback((product: ProductCardData, quantity = 1) => {
    if (product.status !== "ACTIVE") {
      toast.error("Эта позиция сейчас недоступна")
      return
    }
    setItems((current) => {
      const existing = current.find((line) => line.productId === product.id)
      if (existing) {
        return current.map((line) => line.productId === product.id
          ? { ...line, quantity: Math.min(99, line.quantity + quantity) }
          : line)
      }
      return [...current, {
        productId: product.id,
        name: product.name,
        slug: product.slug,
        imageUrl: product.imageUrl,
        imageAlt: product.imageAlt,
        price: product.price,
        quantity: Math.min(99, Math.max(1, quantity)),
      }]
    })
    toast.success("Добавлено в корзину", { description: product.name })
  }, [])

  const updateQuantity = useCallback((productId: string, quantity: number) => {
    if (quantity < 1) {
      setItems((current) => current.filter((line) => line.productId !== productId))
      return
    }
    setItems((current) => current.map((line) => line.productId === productId
      ? { ...line, quantity: Math.min(99, quantity) }
      : line))
  }, [])

  const removeItem = useCallback((productId: string) => {
    setItems((current) => current.filter((line) => line.productId !== productId))
  }, [])

  const replaceItems = useCallback((nextItems: CartLine[]) => {
    setItems(nextItems.filter(isCartLine).slice(0, 30))
  }, [])

  const clearCart = useCallback(() => setItems([]), [])
  const openCart = useCallback(() => setIsOpen(true), [])
  const closeCart = useCallback(() => setIsOpen(false), [])

  const value = useMemo<CartContextValue>(() => ({
    items,
    itemCount: items.reduce((sum, line) => sum + line.quantity, 0),
    subtotalCents: items.reduce((sum, line) => sum + toCents(line.price) * line.quantity, 0),
    isOpen,
    isHydrated,
    addItem,
    updateQuantity,
    removeItem,
    replaceItems,
    clearCart,
    openCart,
    closeCart,
  }), [items, isOpen, isHydrated, addItem, updateQuantity, removeItem, replaceItems, clearCart, openCart, closeCart])

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>
}

export function useCart() {
  const value = useContext(CartContext)
  if (!value) throw new Error("useCart must be used within CartProvider")
  return value
}
