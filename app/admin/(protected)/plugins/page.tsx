import Link from "next/link"
import { Power, ShieldCheck } from "lucide-react"
import { AdminFeedback } from "@/components/admin/admin-feedback"
import { Badge } from "@/components/ui/badge"
import { Button, buttonVariants } from "@/components/ui/button"
import { toggleCustomerDataCookiePluginAction } from "@/app/admin/plugin-actions"
import { getAdminPath } from "@/lib/admin-path"
import { getCustomerDataCookiePluginSettings } from "@/lib/customer-data-cookie"

export const dynamic = "force-dynamic"

type SearchParams = Promise<{ error?: string; saved?: string; _notice?: string }>

export default async function PluginsPage({ searchParams }: { searchParams: SearchParams }) {
  const [params, settings, adminPath] = await Promise.all([
    searchParams,
    getCustomerDataCookiePluginSettings(),
    getAdminPath(),
  ])

  return (
    <div className="flex flex-col gap-7">
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">РАСШИРЕНИЯ</p>
          <h1 className="font-serif mt-2 text-4xl tracking-tight">Плагины</h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground">Дополнительные функции магазина можно настраивать отдельно и отключать без изменения оформления заказов.</p>
        </div>
      </header>
      <AdminFeedback searchParams={params} />

      <section className="overflow-hidden rounded-3xl border border-border/70 bg-card" aria-labelledby="plugins-list-title">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/70 px-4 py-3 sm:px-5">
          <h2 id="plugins-list-title" className="text-sm font-medium">Доступные плагины</h2>
          <p className="text-xs text-muted-foreground">Подключён 1 плагин</p>
        </div>
        <div className="divide-y divide-border/70">
          <article className="flex flex-col justify-between gap-4 p-4 sm:flex-row sm:items-center sm:px-5" aria-labelledby="customer-data-plugin-title">
            <div className="flex min-w-0 items-center gap-4">
              <span className="flex size-16 shrink-0 items-center justify-center rounded-2xl bg-secondary text-secondary-foreground">
                <ShieldCheck className="size-6" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 id="customer-data-plugin-title" className="font-medium">Данные покупателя</h3>
                  <Badge variant={settings.enabled ? "secondary" : "outline"}>
                    {settings.enabled ? "Включён" : "Выключен"}
                  </Badge>
                </div>
                <p className="mt-1 max-w-2xl text-xs leading-relaxed text-muted-foreground">Сохраняет выбранные контактные данные в зашифрованной cookie и подставляет их при оформлении или повторе заказа.</p>
                <p className="mt-1 text-xs text-muted-foreground">Поля и срок хранения настраиваются отдельно.</p>
              </div>
            </div>

            <div className="flex shrink-0 flex-wrap items-center gap-2 sm:justify-end">
              <Link href={`${adminPath}/plugins/customer-data`} className={buttonVariants({ variant: "outline", size: "sm" })}>Настроить</Link>
              <form action={toggleCustomerDataCookiePluginAction}>
                <input type="hidden" name="enabled" value={settings.enabled ? "false" : "true"} />
                <Button
                  type="submit"
                  size="sm"
                  variant={settings.enabled ? "secondary" : "default"}
                  aria-label={`${settings.enabled ? "Отключить" : "Включить"} плагин «Данные покупателя»`}
                >
                  <Power data-icon="inline-start" aria-hidden="true" />
                  {settings.enabled ? "Отключить" : "Включить"}
                </Button>
              </form>
            </div>
          </article>
        </div>
      </section>

      <p className="max-w-3xl text-xs leading-5 text-muted-foreground">Заказы и их состав продолжают сохраняться как раньше. Этот плагин отдельно управляет только заполнением формы из браузерной cookie; при отключении сайт продолжит принимать заказы.</p>
    </div>
  )
}
