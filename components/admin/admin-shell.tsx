// Компонент работает в браузере: нужен текущий адрес для подсветки пункта меню
"use client"

// Ссылки между страницами
import Link from "next/link"
// Оптимизированные изображения
import Image from "next/image"
// Переключатель светлой и тёмной темы
import { ThemeToggle } from "@/components/shop/theme-toggle"
// Хук с текущим путём страницы
import { usePathname } from "next/navigation"
// Обработчик отправки формы для сохранения позиции прокрутки
import { useEffect } from "react"
// Иконки пунктов меню
import { ArrowUpRight, BarChart3, ClipboardList, FileText, LayoutDashboard, LogOut, Package, Palette, PanelsTopLeft, Puzzle, ScrollText, Settings2, Tags, UserRound } from "lucide-react"
// Кнопка
import { Button } from "@/components/ui/button"
// Серверное действие выхода из админки
import { logoutAction } from "@/app/admin/actions"
import { OrderAlerts } from "@/components/admin/order-alerts"

// Пункты меню админки: адрес, название и иконка
function getAdminLinks(adminPath: string) {
  return [
    { href: adminPath, label: "Обзор", icon: LayoutDashboard },
    { href: `${adminPath}/orders`, label: "Заказы", icon: ClipboardList },
    { href: `${adminPath}/analytics`, label: "Статистика", icon: BarChart3 },
    { href: `${adminPath}/pages`, label: "Страницы", icon: FileText },
    { href: `${adminPath}/logs`, label: "Журнал", icon: ScrollText },
    { href: `${adminPath}/products`, label: "Товары", icon: Package },
    { href: `${adminPath}/categories`, label: "Категории", icon: Tags },
    { href: `${adminPath}/homepage`, label: "Главная", icon: PanelsTopLeft },
    { href: `${adminPath}/theme`, label: "Тема", icon: Palette },
    { href: `${adminPath}/plugins`, label: "Плагины", icon: Puzzle },
    { href: `${adminPath}/settings`, label: "Настройки", icon: Settings2 },
    { href: `${adminPath}/account`, label: "Учётная запись", icon: UserRound },
  ]
}

// Каркас админки: боковое меню на компьютере, верхняя панель на телефоне
export function AdminShell({ children, adminPath, storeName, logoUrl, adminName }: { children: React.ReactNode; adminPath: string; storeName: string; logoUrl: string | null; adminName: string }) {
  // Текущий путь нужен, чтобы подсветить активный пункт
  const pathname = usePathname()
  const links = getAdminLinks(adminPath)
  const currentPathname = pathname === "/admin" || pathname.startsWith("/admin/")
    ? `${adminPath}${pathname.slice("/admin".length)}`
    : pathname
  const isActive = (href: string) => href === adminPath
    ? currentPathname === adminPath
    : currentPathname === href || currentPathname.startsWith(`${href}/`)

  useEffect(() => {
    const rememberScroll = (event: Event) => {
      const form = event.target
      if (!(form instanceof HTMLFormElement) || form.method.toLowerCase() !== "post") return
      sessionStorage.setItem("nami-admin-pending-scroll", JSON.stringify({ pathname: window.location.pathname, scrollY: window.scrollY, savedAt: Date.now() }))
    }

    document.addEventListener("submit", rememberScroll, true)
    return () => document.removeEventListener("submit", rememberScroll, true)
  }, [])

  return (
    <div className="min-h-dvh min-w-0 overflow-x-clip bg-transparent text-foreground">
      {/* Боковая панель: видна только на широких экранах (lg и выше) */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col overflow-hidden border-r border-border/70 bg-card lg:flex">
        {/* Логотип, название и переключатель темы */}
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-border/70 px-5 py-5">
          <Link href={adminPath} className="flex min-w-0 items-center gap-3" aria-label={`${storeName}, панель управления`}>
            {/* Логотип показываем, только если он задан */}
            {logoUrl ? <Image src={logoUrl} alt="" width={40} height={40} className="size-10 shrink-0 rounded-full object-cover" /> : null}
            <span className="min-w-0"><span className="block truncate font-display text-xl leading-none">{storeName}</span><span className="mt-1 block text-[9px] font-semibold tracking-[0.18em] text-muted-foreground">ПАНЕЛЬ УПРАВЛЕНИЯ</span></span>
          </Link>
          <ThemeToggle />
        </div>
        {/* Основное меню */}
        <nav aria-label="Разделы панели" className="flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto overscroll-contain p-4 pt-6 [scrollbar-width:thin]">
          {links.map(({ href, label, icon: Icon }) => {
            // «Обзор» активен только на точном совпадении, остальные — по началу пути
            const active = isActive(href)
            return <Link key={href} href={href} aria-current={active ? "page" : undefined} className={`flex items-center gap-3 rounded-xl px-3 py-3 text-sm transition-colors ${active ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-secondary hover:text-secondary-foreground"}`}><Icon aria-hidden="true" />{label}</Link>
          })}
        </nav>
        {/* Низ панели: ссылка на витрину, имя администратора и выход */}
        <div className="shrink-0 border-t border-border/70 p-4">
          <Link href="/" className="mb-2 flex items-center gap-2 rounded-xl px-3 py-2.5 text-xs text-muted-foreground hover:bg-secondary hover:text-secondary-foreground"><ArrowUpRight aria-hidden="true" />Открыть витрину</Link>
          <p className="truncate px-3 pb-2 text-[11px] text-muted-foreground">{adminName}</p>
          <form action={logoutAction}><Button type="submit" variant="ghost" className="w-full justify-start rounded-xl text-muted-foreground"><LogOut data-icon="inline-start" aria-hidden="true" />Выйти</Button></form>
        </div>
      </aside>

      {/* Основная область; на широких экранах сдвинута вправо на ширину боковой панели */}
      <div className="min-w-0 lg:pl-64">
        {/* Верхняя панель для телефонов и планшетов (скрыта на lg и выше) */}
        <header className="sticky top-0 z-20 border-b border-border/70 bg-background/90 px-4 py-3 backdrop-blur-xl sm:px-6 lg:hidden">
          {/* Название, переключатель темы и кнопка выхода */}
          <div className="flex items-center justify-between gap-3"><Link href={adminPath} className="flex min-w-0 items-center gap-2 font-display text-xl">{logoUrl ? <Image src={logoUrl} alt="" width={32} height={32} className="size-8 shrink-0 rounded-full object-cover" /> : null}<span className="truncate">{storeName}<span className="ml-2 font-sans text-[9px] font-semibold tracking-[0.16em] text-muted-foreground">ADMIN</span></span></Link><div className="flex items-center gap-1"><ThemeToggle /><form action={logoutAction}><Button type="submit" variant="ghost" size="sm" className="rounded-full text-xs"><LogOut data-icon="inline-start" aria-hidden="true" />Выйти</Button></form></div></div>
          {/* Прокручиваемое меню в виде «таблеток»; полоса прокрутки скрыта */}
          <nav aria-label="Разделы панели" className="mt-3 flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {links.map(({ href, label }) => {
              const active = isActive(href)
              return <Link key={href} href={href} aria-current={active ? "page" : undefined} className={`shrink-0 rounded-full px-3 py-2 text-[11px] font-medium ${active ? "bg-primary text-primary-foreground" : "bg-secondary text-secondary-foreground"}`}>{label}</Link>
            })}
          </nav>
        </header>
        {/* Сюда подставляется содержимое страницы админки */}
        <main className="mx-auto min-h-dvh w-full min-w-0 max-w-[1600px] overflow-x-clip px-4 py-7 sm:px-6 sm:py-10 lg:px-10">
          <OrderAlerts>{children}</OrderAlerts>
        </main>
      </div>
    </div>
  )
}
