import Link from "next/link"
import { ArrowLeft, ListOrdered } from "lucide-react"
import { AdminFeedback } from "@/components/admin/admin-feedback"
import { MenuDisplayOrderForm } from "@/components/admin/menu-display-order-form"
import { Button } from "@/components/ui/button"
import { prisma } from "@/lib/db"
import { getAdminPath } from "@/lib/admin-path"
import { orderMenuCategories, parseMenuDisplaySettings } from "@/lib/menu-display-order"

export const dynamic = "force-dynamic"

type SearchParams = Promise<{ saved?: string; error?: string }>

export default async function AdminMenuDisplayOrderPage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams
  const [categories, savedSettings, adminPath] = await Promise.all([
    prisma.category.findMany({ orderBy: [{ sortOrder: "asc" }, { name: "asc" }], select: { id: true, name: true, sortOrder: true, isActive: true } }),
    prisma.menuDisplaySettings.findUnique({ where: { id: "default" }, select: { categoryOrder: true, categorySorts: true, globalSort: true } }),
    getAdminPath(),
  ])
  const settings = parseMenuDisplaySettings(savedSettings)
  const orderedCategories = orderMenuCategories(categories, settings.categoryOrder)

  return (
    <div>
      <header className="mb-7 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">КАТАЛОГ</p>
          <h1 className="font-serif mt-2 text-4xl tracking-tight">Порядок показа</h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground">Задайте порядок, который покупатель увидит при открытии меню. Выбранная покупателем сортировка продолжит работать как раньше.</p>
        </div>
        <Button nativeButton={false} render={<Link href={`${adminPath}/products`} />} variant="outline" className="rounded-full"><ArrowLeft data-icon="inline-start" aria-hidden="true" />К товарам</Button>
      </header>
      <AdminFeedback searchParams={params} />
      <MenuDisplayOrderForm
        categories={orderedCategories}
        initialCategoryOrder={orderedCategories.map((category) => category.id)}
        initialCategorySorts={Object.fromEntries(orderedCategories.map((category) => [category.id, settings.categorySorts[category.id] ?? "newest"]))}
        initialGlobalSort={settings.globalSort}
      />
      <p className="mt-5 flex items-center gap-2 text-xs leading-relaxed text-muted-foreground"><ListOrdered aria-hidden="true" />Стандартный порядок после сброса — сначала недавно добавленные товары. Рейтинг для сортировки задаётся в форме товара.</p>
    </div>
  )
}
