// Компонент интерактивный: работает в браузере
"use client"

// Тип для встроенных стилей (цвета бренда)
import type { CSSProperties } from "react"
// Оптимизированные изображения
import Image from "next/image"
// Хук навигации
import { useRouter } from "next/navigation"
// Иконки: минус, плюс, сумка, корзина-удаление
import { Minus, Plus, ShoppingBag, Trash2 } from "lucide-react"
// Кнопка
import { Button } from "@/components/ui/button"
// Выдвижная панель
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet"
// Данные и действия корзины
import { useCart } from "@/components/shop/cart-context"
// Форматирование цены
import { formatPrice } from "@/lib/format"

// Боковая панель корзины; brandStyle передаёт цвета бренда, потому что панель рисуется вне основной разметки
export function CartDrawer({ brandStyle }: { brandStyle: CSSProperties }) {
  const router = useRouter()
  const { items, itemCount, subtotalCents, isOpen, closeCart, updateQuantity, removeItem } = useCart()

  return (
    // Панель закрывается через closeCart, открывается через isOpen
    <Sheet open={isOpen} onOpenChange={(open) => open ? undefined : closeCart()}>
      <SheetContent side="right" style={brandStyle} className="storefront-overlay w-full gap-0 sm:max-w-[440px]">
        {/* Шапка: заголовок и количество позиций */}
        <SheetHeader className="border-b border-border/70 px-5 py-5">
          <SheetTitle className="font-display text-2xl">Корзина</SheetTitle>
          <SheetDescription>{itemCount ? `${itemCount} ${itemCount === 1 ? "позиция" : "позиций"} · можно изменить количество` : "Здесь появятся ваши любимые блюда."}</SheetDescription>
        </SheetHeader>
        {/* Пустая корзина: приглашение в меню */}
        {items.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-4 px-8 text-center">
            <span className="flex size-16 items-center justify-center rounded-2xl bg-muted text-primary"><ShoppingBag aria-hidden="true" /></span>
            <div>
              <p className="font-sans text-2xl font-bold tracking-tight">Пока пусто</p>
              <p className="mt-2 text-sm text-muted-foreground">Выберите роллы — мы бережно соберём их для вас.</p>
            </div>
            {/* Закрываем панель и переходим в каталог */}
            <Button type="button" onClick={() => { closeCart(); router.push("/catalog") }} className="mt-1 rounded-2xl bg-store-accent px-6 text-accent-foreground hover:bg-store-accent/90">Перейти в меню</Button>
          </div>
        ) : (
          <>
            {/* Список позиций с прокруткой */}
            <div className="flex-1 overflow-y-auto px-5 py-2">
              <ul className="divide-y divide-border/70">
                {items.map((item) => (
                  <li key={item.productId} className="flex gap-3 py-4">
                    <Image src={item.imageUrl} alt={item.imageAlt} width={84} height={84} className="size-[84px] shrink-0 rounded-2xl object-cover" />
                    <div className="flex min-w-0 flex-1 flex-col justify-between gap-2">
                      {/* Название и кнопка удаления */}
                      <div className="flex items-start justify-between gap-2">
                        <p className="line-clamp-2 text-sm font-medium leading-snug">{item.name}</p>
                        <Button type="button" variant="ghost" size="icon-xs" aria-label={`Удалить ${item.name}`} onClick={() => removeItem(item.productId)}><Trash2 aria-hidden="true" /></Button>
                      </div>
                      {/* Количество (минус, число, плюс) и сумма по позиции */}
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-1 rounded-full border border-border px-1">
                          <Button type="button" variant="ghost" size="icon-xs" aria-label={`Уменьшить количество ${item.name}`} onClick={() => updateQuantity(item.productId, item.quantity - 1)}><Minus aria-hidden="true" /></Button>
                          <span className="min-w-5 text-center text-xs tabular-nums" aria-live="polite">{item.quantity}</span>
                          <Button type="button" variant="ghost" size="icon-xs" aria-label={`Увеличить количество ${item.name}`} onClick={() => updateQuantity(item.productId, item.quantity + 1)}><Plus aria-hidden="true" /></Button>
                        </div>
                        <p className="text-sm font-semibold tabular-nums">{formatPrice(Number(item.price) * item.quantity)}</p>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
            {/* Низ панели: итог и кнопка оформления */}
            <div className="border-t border-border/70 px-5 py-5">
              <div className="mb-4 flex items-center justify-between text-sm">
                <span className="text-muted-foreground">Сумма заказа</span>
                <span className="font-semibold tabular-nums">{formatPrice(subtotalCents / 100)}</span>
              </div>
              {/* Закрываем панель и переходим к оформлению */}
              <Button type="button" className="h-12 w-full rounded-2xl bg-store-accent text-sm font-semibold text-accent-foreground hover:bg-store-accent/90" onClick={() => { closeCart(); router.push("/checkout") }}>
                Оформить заказ <span className="ml-auto tabular-nums">{formatPrice(subtotalCents / 100)}</span>
              </Button>
              <p className="mt-3 text-center text-[11px] text-muted-foreground">Стоимость доставки рассчитаем при оформлении</p>
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  )
}
