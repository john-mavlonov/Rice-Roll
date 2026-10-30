import { AdminFeedback } from "@/components/admin/admin-feedback"
import { BannerForm } from "@/components/admin/banner-form"
import { HomeSectionsForm } from "@/components/admin/home-sections-form"
import { Button } from "@/components/ui/button"
import { prisma } from "@/lib/db"
import { deleteBannerAction } from "@/app/admin/actions"
import { DEFAULT_HOME_SECTIONS } from "@/lib/site-config"

type SearchParams = Promise<{ error?: string; saved?: string; deleted?: string }>
export const dynamic = "force-dynamic"

export default async function AdminHomepagePage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams
  const [banners, sections] = await Promise.all([
    prisma.banner.findMany({ orderBy: { sortOrder: "asc" } }),
    prisma.homeSection.findMany({ orderBy: { sortOrder: "asc" } }),
  ])
  const orderedSections = sections.length ? sections.map(({ key, label, isActive, sortOrder }) => ({ key, label, isActive, sortOrder })) : DEFAULT_HOME_SECTIONS

  return (
    <div>
      <header className="mb-7"><p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-store-accent">КОНТЕНТ</p><h1 className="font-display mt-2 text-4xl tracking-tight">Главная страница</h1><p className="mt-2 text-sm text-muted-foreground">Баннеры и порядок блоков, которые видят гости.</p></header>
      <AdminFeedback searchParams={params} />
      <section className="mb-8 rounded-3xl border border-border/70 bg-card p-5 sm:p-7"><div className="mb-5"><p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">КОМПОЗИЦИЯ</p><h2 className="font-display mt-2 text-2xl">Блоки главной</h2></div><HomeSectionsForm initialSections={orderedSections} /></section>
      <div className="mb-4 flex items-end justify-between gap-4"><div><p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">ПРОМО</p><h2 className="font-display mt-2 text-2xl">Баннеры</h2></div><span className="text-xs text-muted-foreground">Активные баннеры показываются по порядку.</span></div>
      <section className="mb-5 rounded-3xl border border-border/70 bg-card p-5 sm:p-7"><details><summary className="cursor-pointer font-semibold">Добавить баннер</summary><div className="mt-5"><BannerForm /></div></details></section>
      <div className="space-y-4">{banners.map((banner) => <article key={banner.id} className="rounded-3xl border border-border/70 bg-card p-5 sm:p-7"><div className="flex flex-wrap items-center justify-between gap-3"><div><p className="font-semibold">{banner.title}</p><p className="mt-1 text-xs text-muted-foreground">Порядок {banner.sortOrder} · {banner.isActive ? "Активен" : "Скрыт"}</p></div><form action={deleteBannerAction}><input type="hidden" name="id" value={banner.id} /><Button type="submit" variant="ghost" className="rounded-full text-xs text-destructive hover:text-destructive">Удалить</Button></form></div><details className="mt-4 border-t border-border/70 pt-4"><summary className="cursor-pointer text-xs font-medium text-muted-foreground">Редактировать баннер</summary><div className="mt-5"><BannerForm banner={banner} /></div></details></article>)}</div>
      {!banners.length && <p className="rounded-3xl border border-dashed border-border px-6 py-10 text-center text-sm text-muted-foreground">Добавьте первый баннер — витрина использует стартовый баннер до этого.</p>}
    </div>
  )
}
