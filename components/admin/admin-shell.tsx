"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { ArrowUpRight, ClipboardList, LayoutDashboard, LogOut, Package, PanelsTopLeft, Settings2, Tags } from "lucide-react"
import { Button } from "@/components/ui/button"
import { logoutAction } from "@/app/admin/actions"

const links = [
  { href: "/admin", label: "Обзор", icon: LayoutDashboard },
  { href: "/admin/orders", label: "Заказы", icon: ClipboardList },
  { href: "/admin/products", label: "Товары", icon: Package },
  { href: "/admin/categories", label: "Категории", icon: Tags },
  { href: "/admin/homepage", label: "Главная", icon: PanelsTopLeft },
  { href: "/admin/settings", label: "Настройки", icon: Settings2 },
]

export function AdminShell({ children, storeName, adminName }: { children: React.ReactNode; storeName: string; adminName: string }) {
  const pathname = usePathname()
  return (
    <div className="min-h-dvh bg-background text-foreground">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-border/70 bg-card lg:flex">
        <div className="border-b border-border/70 px-6 py-6">
          <Link href="/admin" className="flex items-center gap-3" aria-label={`${storeName}, панель управления`}>
            <span className="flex size-10 items-center justify-center rounded-full bg-primary font-display text-xl text-primary-foreground">N</span>
            <span><span className="block font-display text-xl leading-none">{storeName}</span><span className="mt-1 block text-[9px] font-semibold tracking-[0.18em] text-muted-foreground">ПАНЕЛЬ УПРАВЛЕНИЯ</span></span>
          </Link>
        </div>
        <nav aria-label="Разделы панели" className="flex flex-1 flex-col gap-1 p-4 pt-6">
          {links.map(({ href, label, icon: Icon }) => {
            const active = href === "/admin" ? pathname === href : pathname.startsWith(href)
            return <Link key={href} href={href} aria-current={active ? "page" : undefined} className={`flex items-center gap-3 rounded-xl px-3 py-3 text-sm transition-colors ${active ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-secondary hover:text-foreground"}`}><Icon aria-hidden="true" />{label}</Link>
          })}
        </nav>
        <div className="border-t border-border/70 p-4">
          <Link href="/" className="mb-2 flex items-center gap-2 rounded-xl px-3 py-2.5 text-xs text-muted-foreground hover:bg-secondary hover:text-foreground"><ArrowUpRight aria-hidden="true" />Открыть витрину</Link>
          <p className="truncate px-3 pb-2 text-[11px] text-muted-foreground">{adminName}</p>
          <form action={logoutAction}><Button type="submit" variant="ghost" className="w-full justify-start rounded-xl text-muted-foreground"><LogOut data-icon="inline-start" aria-hidden="true" />Выйти</Button></form>
        </div>
      </aside>

      <div className="lg:pl-64">
        <header className="sticky top-0 z-20 border-b border-border/70 bg-background/90 px-4 py-3 backdrop-blur-xl sm:px-6 lg:hidden">
          <div className="flex items-center justify-between gap-4"><Link href="/admin" className="font-display text-xl">{storeName}<span className="ml-2 font-sans text-[9px] font-semibold tracking-[0.16em] text-muted-foreground">ADMIN</span></Link><form action={logoutAction}><Button type="submit" variant="ghost" size="sm" className="rounded-full text-xs"><LogOut data-icon="inline-start" aria-hidden="true" />Выйти</Button></form></div>
          <nav aria-label="Разделы панели" className="mt-3 flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {links.map(({ href, label }) => {
              const active = href === "/admin" ? pathname === href : pathname.startsWith(href)
              return <Link key={href} href={href} aria-current={active ? "page" : undefined} className={`shrink-0 rounded-full px-3 py-2 text-[11px] font-medium ${active ? "bg-primary text-primary-foreground" : "bg-secondary/70 text-muted-foreground"}`}>{label}</Link>
            })}
          </nav>
        </header>
        <main className="mx-auto min-h-dvh w-full max-w-[1600px] px-4 py-7 sm:px-6 sm:py-10 lg:px-10">{children}</main>
      </div>
    </div>
  )
}
