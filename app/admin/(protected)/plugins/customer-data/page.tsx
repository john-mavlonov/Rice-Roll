import Link from "next/link"
import { ArrowLeft, LockKeyhole } from "lucide-react"
import { AdminFeedback } from "@/components/admin/admin-feedback"
import { Button, buttonVariants } from "@/components/ui/button"
import { Field, FieldContent, FieldDescription, FieldGroup, FieldLabel, FieldLegend, FieldSet } from "@/components/ui/field"
import { saveCustomerDataCookiePluginSettingsAction } from "@/app/admin/plugin-actions"
import { getAdminPath } from "@/lib/admin-path"
import { getCustomerDataCookiePluginSettings } from "@/lib/customer-data-cookie"

export const dynamic = "force-dynamic"

type SearchParams = Promise<{ error?: string; saved?: string; _notice?: string }>

const savedFields = [
  { name: "saveName", id: "saveName", title: "Имя", description: "Подставлять имя в форме заказа.", defaultKey: "saveName" },
  { name: "savePhone", id: "savePhone", title: "Телефон", description: "Подставлять номер для связи по заказу.", defaultKey: "savePhone" },
  { name: "saveAddress", id: "saveAddress", title: "Адрес", description: "Подставлять последний адрес доставки.", defaultKey: "saveAddress" },
  { name: "saveComment", id: "saveComment", title: "Комментарий", description: "Подставлять последний комментарий к заказу.", defaultKey: "saveComment" },
  { name: "saveFulfillment", id: "saveFulfillment", title: "Способ получения", description: "Запоминать доставку или самовывоз и выбирать его при следующем заказе.", defaultKey: "saveFulfillment" },
] as const

export default async function CustomerDataPluginSettingsPage({ searchParams }: { searchParams: SearchParams }) {
  const [params, settings, adminPath] = await Promise.all([
    searchParams,
    getCustomerDataCookiePluginSettings(),
    getAdminPath(),
  ])

  return (
    <div className="flex flex-col gap-7">
      <header className="flex flex-col items-start gap-4">
        <Link href={`${adminPath}/plugins`} className={buttonVariants({ variant: "ghost", size: "sm" })}>
          <ArrowLeft data-icon="inline-start" aria-hidden="true" />К списку плагинов
        </Link>
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-foreground">НАСТРОЙКИ ПЛАГИНА</p>
          <h1 className="font-display mt-2 text-4xl tracking-tight">Данные покупателя</h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">Выберите, какие поля запоминать для быстрого оформления заказов. Неотмеченные данные не попадут в cookie.</p>
        </div>
      </header>
      <AdminFeedback searchParams={params} />

      <form action={saveCustomerDataCookiePluginSettingsAction} className="flex flex-col gap-6">
        <section className="rounded-3xl border border-border/70 bg-card p-5 sm:p-7">
          <FieldSet>
            <FieldLegend>Сохраняемые данные</FieldLegend>
            <FieldDescription>В cookie сохраняются только отмеченные поля. Настройка включения плагина находится в разделе «Плагины».</FieldDescription>
            <FieldGroup className="mt-2 gap-3">
              {savedFields.map((field) => (
                <Field key={field.id} orientation="horizontal" className="items-start rounded-2xl border border-border/70 p-4">
                  <input id={field.id} name={field.name} type="checkbox" defaultChecked={settings[field.defaultKey]} className="mt-1 size-4 shrink-0 accent-primary" />
                  <FieldContent>
                    <FieldLabel htmlFor={field.id}>{field.title}</FieldLabel>
                    <FieldDescription>{field.description}</FieldDescription>
                  </FieldContent>
                </Field>
              ))}
            </FieldGroup>
          </FieldSet>
        </section>

        <section className="rounded-3xl border border-border/70 bg-card p-5 sm:p-7">
          <FieldSet>
            <FieldLegend>Срок хранения</FieldLegend>
            <FieldDescription>Без срока cookie будет сессионной и исчезнет после закрытия браузера. Изменение срока применяется при следующем сохранении данных.</FieldDescription>
            <FieldGroup className="mt-2">
              <Field>
                <FieldLabel htmlFor="cookieMaxAgeDays">Как долго хранить данные</FieldLabel>
                <select id="cookieMaxAgeDays" name="cookieMaxAgeDays" defaultValue={settings.cookieMaxAgeDays === null ? "session" : String(settings.cookieMaxAgeDays)} className="flex h-10 w-full max-w-sm rounded-xl border border-input bg-background px-3 py-2 text-sm text-foreground shadow-xs outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50">
                  <option value="session">До закрытия браузера</option>
                  <option value="7">7 дней</option>
                  <option value="30">30 дней</option>
                  <option value="90">90 дней</option>
                  <option value="365">1 год</option>
                </select>
              </Field>
            </FieldGroup>
          </FieldSet>
        </section>

        <section className="flex items-start gap-3 rounded-3xl border border-primary/20 bg-secondary/35 p-5 sm:p-6" aria-label="Защита данных">
          <LockKeyhole className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden="true" />
          <div>
            <h2 className="text-sm font-semibold">Шифрование всегда включено</h2>
            <p className="mt-1 text-xs leading-5 text-muted-foreground">Данные шифруются AES-256-GCM на сервере и хранятся в HttpOnly cookie с флагом Secure. Скрипты страницы не могут прочитать cookie. Для сохранения данных сайт должен работать по HTTPS; на HTTP-адресе браузер не примет такую cookie.</p>
          </div>
        </section>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <Button type="submit" className="sm:min-w-44">Сохранить настройки</Button>
          <p className="max-w-xl text-xs leading-5 text-muted-foreground">Плагин сейчас {settings.enabled ? "включён" : "выключен"}. Его можно переключить в разделе «Плагины»; сохранение настроек не меняет состояние сайта.</p>
        </div>
      </form>
    </div>
  )
}
