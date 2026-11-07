import Link from "next/link"
import { Power, Puzzle, ShieldCheck } from "lucide-react"
import { AdminFeedback } from "@/components/admin/admin-feedback"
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
      <header>
        <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-foreground">РАСШИРЕНИЯ</p>
        <h1 className="font-display mt-2 text-4xl tracking-tight">Плагины</h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">Дополнительные функции магазина можно настраивать отдельно и отключать без изменения оформления заказов.</p>
      </header>
      <AdminFeedback searchParams={params} />

      <section className="rounded-3xl border border-border/70 bg-card p-5 sm:p-7" aria-labelledby="customer-data-plugin-title">
        <div className="flex flex-col gap-6 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex min-w-0 items-start gap-4">
            <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-secondary text-secondary-foreground"><ShieldCheck aria-hidden="true" /></span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-3">
                <h2 id="customer-data-plugin-title" className="font-display text-2xl">Данные покупателя</h2>
                <span role="status" className={`rounded-full px-3 py-1 text-xs font-medium ${settings.enabled ? "bg-primary/10 text-primary" : "bg-secondary text-secondary-foreground"}`}>
                  {settings.enabled ? "Включён" : "Выключен"}
                </span>
              </div>
              <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">Запоминает выбранные контактные данные в зашифрованной cookie этого браузера и подставляет их при следующем оформлении или повторе заказа.</p>
              <p className="mt-3 flex items-start gap-2 text-xs leading-5 text-muted-foreground"><Puzzle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />Настройки срока хранения и списка полей применяются только к этому плагину.</p>
            </div>
          </div>

          <div className="flex shrink-0 flex-col gap-2 sm:items-end">
            <Link href={`${adminPath}/plugins/customer-data`} className={buttonVariants({ variant: "outline", size: "sm" })}>Настроить</Link>
            <form action={toggleCustomerDataCookiePluginAction}>
              <input type="hidden" name="enabled" value={settings.enabled ? "false" : "true"} />
              <Button type="submit" size="sm" variant={settings.enabled ? "secondary" : "default"}>
                <Power data-icon="inline-start" aria-hidden="true" />
                {settings.enabled ? "Отключить" : "Включить"}
              </Button>
            </form>
          </div>
        </div>
      </section>

      <p className="max-w-3xl text-xs leading-5 text-muted-foreground">Заказы и их состав продолжают сохраняться как раньше. Этот плагин отдельно управляет только заполнением формы из браузерной cookie; при отключении сайт продолжит принимать заказы.</p>
    </div>
  )
}
