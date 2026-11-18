// Карточка товара
import { ProductCard } from "@/components/shop/product-card"
// Тип товара витрины
import type { ProductCardData } from "@/lib/storefront"

// Сетка карточек товаров; className позволяет добавить свои классы снаружи
export function ProductGrid({ products, className = "" }: { products: ProductCardData[]; className?: string }) {
  // Если товаров нет — показываем дружелюбное сообщение
  if (products.length === 0) {
    return (
      <div className="rounded-[1.5rem] border border-dashed border-border px-6 py-14 text-center">
        <p className="font-display text-2xl">Пока нет блюд в этом разделе</p>
        <p className="mx-auto mt-2 max-w-sm text-sm text-muted-foreground">Загляните позже или выберите другую категорию.</p>
      </div>
    )
  }

  return (
    // 2 колонки на телефоне, 3 на планшете, 4 на компьютере
    <div className={`grid grid-cols-2 gap-3 sm:gap-5 md:grid-cols-3 xl:grid-cols-4 ${className}`}>
      {products.map((product) => <ProductCard key={product.id} product={product} />)}
    </div>
  )
}
