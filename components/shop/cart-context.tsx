// Компонент интерактивный: корзина живёт в браузере
"use client"

// Инструменты React для общего состояния (контекста)
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react"
// Всплывающие уведомления
import { toast } from "sonner"
// Тип товара витрины
import type { ProductCardData } from "@/lib/storefront"
// Перевод цены из рублей в копейки (чтобы не терять точность)
import { toCents } from "@/lib/format"

// Одна позиция корзины
export type CartLine = {
  productId: string
  name: string
  slug: string
  imageUrl: string
  imageAlt: string
  // Цена строкой, как приходит из базы
  price: string
  quantity: number
}

// Всё, что корзина предоставляет остальным компонентам
type CartContextValue = {
  items: CartLine[]
  // Общее количество штук
  itemCount: number
  // Сумма в копейках
  subtotalCents: number
  // Открыта ли боковая панель корзины
  isOpen: boolean
  // Загружена ли корзина из localStorage
  isHydrated: boolean
  addItem: (product: ProductCardData, quantity?: number) => void
  updateQuantity: (productId: string, quantity: number) => void
  removeItem: (productId: string) => void
  replaceItems: (items: CartLine[]) => void
  clearCart: () => void
  openCart: () => void
  closeCart: () => void
}

import { MAX_CART_ITEMS, MAX_ITEM_QUANTITY } from "@/lib/schemas"

// Ключ, под которым корзина хранится в localStorage браузера
const storageKey = "nami-cart-v1"
// Общий контекст корзины
const CartContext = createContext<CartContextValue | null>(null)

// Проверяет, что неизвестное значение — корректная позиция корзины (данные из localStorage нельзя считать доверенными)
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
    && (line.quantity ?? 0) <= MAX_ITEM_QUANTITY
    && Number.isFinite(Number(line.price))
}

// Читает корзину из localStorage; при любой ошибке возвращает пустую
function loadCart() {
  try {
    const parsed: unknown = JSON.parse(window.localStorage.getItem(storageKey) ?? "[]")
    // Оставляем только корректные позиции в пределах лимита корзины
    return Array.isArray(parsed) ? parsed.filter(isCartLine).slice(0, MAX_CART_ITEMS) : []
  } catch {
    return []
  }
}

// Провайдер корзины: оборачивает приложение и раздаёт состояние
export function CartProvider({ children }: { children: ReactNode }) {
  // Позиции корзины
  const [items, setItems] = useState<CartLine[]>([])
  // Флаг «корзина уже прочитана из хранилища»
  const [isHydrated, setIsHydrated] = useState(false)
  // Открыта ли панель корзины
  const [isOpen, setIsOpen] = useState(false)

  // При первом показе загружаем корзину из localStorage
  useEffect(() => {
    setItems(loadCart())
    setIsHydrated(true)
  }, [])

  // После каждого изменения сохраняем корзину обратно
  useEffect(() => {
    // Пока не загрузили — не перезаписываем сохранённые данные пустой корзиной
    if (!isHydrated) return
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(items))
    } catch {
      toast.error("Не удалось сохранить корзину на этом устройстве")
    }
  }, [items, isHydrated])

  // Добавление товара
  const addItem = useCallback((product: ProductCardData, quantity = 1) => {
    // Недоступный товар в корзину не кладём
    if (product.status !== "ACTIVE") {
      toast.error("Эта позиция сейчас недоступна")
      return
    }
    let limitReached = false
    setItems((current) => {
      const existing = current.find((line) => line.productId === product.id)
      // Товар уже в корзине — увеличиваем количество (до MAX_ITEM_QUANTITY)
      if (existing) {
        return current.map((line) => line.productId === product.id
          ? { ...line, quantity: Math.min(MAX_ITEM_QUANTITY, line.quantity + quantity) }
          : line)
      }
      if (current.length >= MAX_CART_ITEMS) {
        limitReached = true
        return current
      }
      // Иначе добавляем новую позицию
      return [...current, {
        productId: product.id,
        name: product.name,
        slug: product.slug,
        imageUrl: product.imageUrl,
        imageAlt: product.imageAlt,
        price: product.price,
        quantity: Math.min(MAX_ITEM_QUANTITY, Math.max(1, quantity)),
      }]
    })
    if (limitReached) {
      toast.error(`В корзине может быть не более ${MAX_CART_ITEMS} позиций`)
      return
    }
    toast.success("Добавлено в корзину", { description: product.name })
  }, [])

  // Изменение количества; если стало меньше 1 — позиция удаляется
  const updateQuantity = useCallback((productId: string, quantity: number) => {
    if (quantity < 1) {
      setItems((current) => current.filter((line) => line.productId !== productId))
      return
    }
    setItems((current) => current.map((line) => line.productId === productId
      ? { ...line, quantity: Math.min(MAX_ITEM_QUANTITY, quantity) }
      : line))
  }, [])

  // Удаление позиции
  const removeItem = useCallback((productId: string) => {
    setItems((current) => current.filter((line) => line.productId !== productId))
  }, [])

  // Полная замена содержимого (используется при повторе заказа)
  const replaceItems = useCallback((nextItems: CartLine[]) => {
    setItems(nextItems.filter(isCartLine).slice(0, MAX_CART_ITEMS))
  }, [])

  // Очистка корзины после заказа
  const clearCart = useCallback(() => setItems([]), [])
  // Открыть и закрыть боковую панель
  const openCart = useCallback(() => setIsOpen(true), [])
  const closeCart = useCallback(() => setIsOpen(false), [])

  // Собираем значение контекста; useMemo не даёт пересоздавать его без причины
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

// Хук для доступа к корзине из любого компонента внутри провайдера
export function useCart() {
  const value = useContext(CartContext)
  // Защита от использования вне CartProvider
  if (!value) throw new Error("useCart must be used within CartProvider")
  return value
}
