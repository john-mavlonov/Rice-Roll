import type { CSSProperties, ReactNode } from "react"
import { Clock3, MapPin } from "lucide-react"
import { ShopProviders } from "@/components/shop/shop-providers"
import { SiteHeader } from "@/components/shop/site-header"
import { SiteFooter } from "@/components/shop/site-footer"
import { StoreFooter } from "@/components/shop/store-footer"
import { MobileNav } from "@/components/shop/mobile-nav"
import { Toaster } from "@/components/ui/sonner"
import { getBrandStyle } from "@/lib/brand-style"
import { getFooterInfoPages, getStoreContext } from "@/lib/storefront"
import { getRestaurantStatus, getTodayHoursLabel } from "@/lib/schedule"

export const dynamic = "force-dynamic"

export default async function StoreLayout({ children }: { children: ReactNode }) {
  const [context, footerPages] = await Promise.all([getStoreContext(), getFooterInfoPages()])
  const brandStyle = getBrandStyle(context.settings)
  const status = context.databaseReady
    ? getRestaurantStatus(context.settings, context.workingHours)
    : { isOpen: false, label: "Меню появится после настройки SQLite", nextOpening: null }
  const statusBannerMode = context.settings.statusBannerMode
  const showStatusBanner = statusBannerMode === "ALWAYS"
    || (statusBannerMode === "OPEN" && status.isOpen)
    || (statusBannerMode === "CLOSED" && !status.isOpen)
  const statusBannerText = context.settings.statusBannerText.trim()
    || (context.databaseReady ? status.label : "Готовим после заказа · самовывоз")

  return (
    <div style={brandStyle} className="min-h-dvh bg-background text-foreground">
      <ShopProviders brandStyle={brandStyle}>
        {showStatusBanner && (
          <div className="bg-primary text-primary-foreground">
            <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-4 px-4 py-2 text-[11px] sm:px-6 lg:px-10">
              <p className="flex items-center gap-2 tracking-[0.02em]">
                <span className="size-1.5 rounded-full bg-store-accent" aria-hidden="true" />
                <span>{statusBannerText}</span>
              </p>
              <div className="hidden items-center gap-5 text-primary-foreground/75 sm:flex">
                {context.settings.address && <span className="flex items-center gap-1.5"><MapPin aria-hidden="true" />{context.settings.address}</span>}
                <span className="flex items-center gap-1.5"><Clock3 aria-hidden="true" />{context.databaseReady ? getTodayHoursLabel(context.settings, context.workingHours) : "Часы работы настраиваются"}</span>
              </div>
            </div>
          </div>
        )}
        <SiteHeader settings={context.settings} />
        <main className="min-h-[65vh] pb-24 md:pb-0">{children}</main>
        <StoreFooter visibility={context.settings.footerVisibility}>
          <SiteFooter settings={context.settings} pages={footerPages} />
        </StoreFooter>
        <MobileNav />
      </ShopProviders>
      <Toaster position="top-right" richColors style={brandStyle} />
    </div>
  )
}
