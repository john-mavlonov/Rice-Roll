import Link from "next/link"
import { CalendarDays, Clock3, CreditCard, MapPin, Power, Send, ShieldCheck, Store } from "lucide-react"
import { AdminFeedback } from "@/components/admin/admin-feedback"
import { ConfirmActionForm } from "@/components/admin/confirm-action-form"
import { Badge } from "@/components/ui/badge"
import { Button, buttonVariants } from "@/components/ui/button"
import { toggleCustomerDataCookiePluginAction, toggleDeliveryPluginAction, togglePaymentPluginAction, togglePickupPluginAction, togglePreordersPluginAction, toggleStatusBannerPluginAction, toggleTelegramPluginAction } from "@/app/admin/plugin-actions"
import { getAdminPath } from "@/lib/admin-path"
import { getCustomerDataCookiePluginSettings } from "@/lib/customer-data-cookie"
import { getStoreContext } from "@/lib/storefront"
import { prisma } from "@/lib/db"

export const dynamic = "force-dynamic"

type SearchParams = Promise<{ error?: string; saved?: string; _notice?: string }>

export default async function PluginsPage({ searchParams }: { searchParams: SearchParams }) {
  const [params, settings, context, adminPath, telegramSettings, paymentSettings] = await Promise.all([
    searchParams,
    getCustomerDataCookiePluginSettings(),
    getStoreContext(),
    getAdminPath(),
    prisma.integrationSettings.findUnique({ where: { id: "default" }, select: { telegramOrderNotificationsEnabled: true } }),
    prisma.paymentSettings.findUnique({ where: { id: "default" }, select: { enabled: true } }),
  ])
  const plugins = [
    { id: "delivery", title: "Доставка", description: "Зона, фиксированная стоимость внутри радиуса и проверка адреса.", href: `${adminPath}/plugins/delivery`, enabled: context.delivery.deliveryEnabled, icon: MapPin, toggleAction: toggleDeliveryPluginAction },
    { id: "pickup", title: "Самовывоз", description: "Адрес ресторана для оформления, футера и ссылки на 2ГИС.", href: `${adminPath}/plugins/pickup`, enabled: context.delivery.pickupEnabled, icon: Store, toggleAction: togglePickupPluginAction },
    { id: "preorders", title: "Предзаказ", description: "Выбор покупателем даты и времени получения заказа.", href: `${adminPath}/plugins/preorders`, enabled: context.settings.preordersEnabled, icon: CalendarDays, toggleAction: togglePreordersPluginAction },
    { id: "telegram", title: "Telegram", description: "Уведомления о новых заказах, шаблон сообщения и подключение бота.", href: `${adminPath}/plugins/telegram`, enabled: telegramSettings?.telegramOrderNotificationsEnabled ?? true, icon: Send, toggleAction: toggleTelegramPluginAction },
    { id: "payment", title: "Оплата наличными или переводом", description: "Способы оплаты для доставки и самовывоза, реквизиты и инструкция для покупателей.", href: `${adminPath}/plugins/payment`, enabled: paymentSettings?.enabled ?? true, icon: CreditCard, toggleAction: togglePaymentPluginAction },
    { id: "status-banner", title: "Плашка статуса", description: "Верхняя плашка со статусом ресторана, адресом и часами работы.", href: `${adminPath}/plugins/status-banner`, enabled: context.settings.statusBannerEnabled, icon: Clock3, toggleAction: toggleStatusBannerPluginAction },
    { id: "customer-data", title: "Данные покупателя", description: "Запоминает выбранные контактные поля и способ получения в зашифрованной cookie.", href: `${adminPath}/plugins/customer-data`, enabled: settings.enabled, icon: ShieldCheck, toggleAction: toggleCustomerDataCookiePluginAction },
  ]
  const enabledCount = plugins.filter((plugin) => plugin.enabled).length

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
          <p className="text-xs text-muted-foreground">Включено {enabledCount} из {plugins.length}</p>
        </div>
        <div className="divide-y divide-border/70">
          {plugins.map((plugin) => {
            const Icon = plugin.icon
            return (
              <article key={plugin.id} className="flex flex-col justify-between gap-4 p-4 sm:flex-row sm:items-center sm:px-5">
                <div className="flex min-w-0 items-center gap-4">
                  <span className="flex size-16 shrink-0 items-center justify-center rounded-2xl bg-secondary text-secondary-foreground">
                    <Icon className="size-6" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-medium">{plugin.title}</h3>
                      <Badge variant={plugin.enabled ? "secondary" : "outline"}>{plugin.enabled ? "Включён" : "Выключен"}</Badge>
                    </div>
                    <p className="mt-1 max-w-2xl text-xs leading-relaxed text-muted-foreground">{plugin.description}</p>
                  </div>
                </div>
                <div className="flex shrink-0 flex-wrap items-center gap-2 sm:justify-end">
                  <Link href={plugin.href} className={buttonVariants({ variant: "outline", size: "sm" })}>Настроить</Link>
                  <ConfirmActionForm
                    action={plugin.toggleAction}
                    confirmation={plugin.enabled ? { title: `Отключить плагин «${plugin.title}»?`, description: "Покупатели перестанут пользоваться его функциями. Плагин можно будет включить снова.", confirmLabel: "Отключить" } : undefined}
                  >
                    <input type="hidden" name="enabled" value={plugin.enabled ? "false" : "true"} />
                    <Button type="submit" size="sm" variant={plugin.enabled ? "secondary" : "default"} aria-label={`${plugin.enabled ? "Отключить" : "Включить"} плагин «${plugin.title}»`}>
                      <Power data-icon="inline-start" aria-hidden="true" />{plugin.enabled ? "Отключить" : "Включить"}
                    </Button>
                  </ConfirmActionForm>
                </div>
              </article>
            )
          })}
        </div>
      </section>

      <p className="max-w-3xl text-xs leading-5 text-muted-foreground">Каждый плагин включается независимо. Выключенные модули не выполняют свои функции и не показывают связанные элементы на витрине.</p>
    </div>
  )
}
