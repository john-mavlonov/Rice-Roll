import type { Metadata } from "next"
import Link from "next/link"
import { ArrowLeft } from "lucide-react"
import { ProductBulkEditor } from "@/components/admin/product-bulk-editor"
import { buttonVariants } from "@/components/ui/button"
import { EMPTY_PRODUCT_BULK_FILTERS } from "@/lib/product-bulk-edit-schema"
import { getProductBulkCategories, getProductBulkPage } from "@/lib/product-bulk-edit.server"
import { getAdminPath } from "@/lib/admin-path"

export const dynamic = "force-dynamic"
export const metadata: Metadata = {
  title: "Массовое редактирование товаров | Rice&Roll",
  description: "Безопасное массовое редактирование параметров товаров в административной панели.",
  robots: { index: false, follow: false },
}

export default async function AdminProductBulkEditPage() {
  const [categories, initialPage, adminPath] = await Promise.all([
    getProductBulkCategories(),
    getProductBulkPage(EMPTY_PRODUCT_BULK_FILTERS, 1),
    getAdminPath(),
  ])

  return (
    <div className="min-w-0">
      <header className="mb-7 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div className="min-w-0">
          <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">КАТАЛОГ</p>
          <h1 className="mt-2 font-serif text-4xl tracking-tight text-balance">Массовое редактирование</h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground">Отберите товары, отметьте только нужные поля и проверьте сводку перед применением изменений.</p>
        </div>
        <Link href={`${adminPath}/products`} className={buttonVariants({ variant: "outline", className: "shrink-0 rounded-full" })}>
          <ArrowLeft data-icon="inline-start" aria-hidden="true" />К товарам
        </Link>
      </header>

      <ProductBulkEditor
        adminPath={adminPath}
        categories={categories}
        initialPage={initialPage}
        totalCatalogCount={initialPage.total}
      />
    </div>
  )
}
