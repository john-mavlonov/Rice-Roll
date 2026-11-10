import Link from "next/link"
import { ArrowLeft, Clock3, Power } from "lucide-react"
import { AdminFeedback } from "@/components/admin/admin-feedback"
import { ConfirmActionForm } from "@/components/admin/confirm-action-form"
import { Badge } from "@/components/ui/badge"
import { Button, buttonVariants } from "@/components/ui/button"
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { saveStatusBannerPluginSettingsAction, toggleStatusBannerPluginAction } from "@/app/admin/plugin-actions"
import { getAdminPath } from "@/lib/admin-path"
import { getStoreContext } from "@/lib/storefront"

export const dynamic = "force-dynamic"

type SearchParams = Promise<{ error?: string; saved?: string; _notice?: string }>

export default async function StatusBannerPluginPage({ searchParams }: { searchParams: SearchParams }) {
  const [params, context, adminPath] = await Promise.all([searchParams, getStoreContext(), getAdminPath()])
  const { settings } = context
  const mode = ["ALWAYS", "OPEN", "CLOSED"].includes(settings.statusBannerMode) ? settings.statusBannerMode : "ALWAYS"

  return (
    <div className="flex flex-col gap-7">
      <header className="flex flex-col items-start gap-4">
        <Link href={`${adminPath}/plugins`} className={buttonVariants({ variant: "ghost", size: "sm" })}>
          <ArrowLeft data-icon="inline-start" aria-hidden="true" />К списку плагинов
        </Link>
        <div className="flex flex-wrap items-center gap-3">
          <div>
            <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">ПЛАГИН ВИТРИНЫ</p>
            <h1 className="font-display mt-2 text-4xl tracking-tight">Плашка статуса</h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">Верхняя строка сайта показывает статус ресторана, адрес и часы работы. Отключите плагин, чтобы полностью убрать её с витрины.</p>
          </div>
          <Badge variant={settings.statusBannerEnabled ? "secondary" : "outline"}>{settings.statusBannerEnabled ? "Включён" : "Выключен"}</Badge>
        </div>
        <ConfirmActionForm
          action={toggleStatusBannerPluginAction}
          confirmation={settings.statusBannerEnabled ? { title: "Отключить плагин «Плашка статуса»?", description: "Плашка статуса перестанет отображаться на сайте. Плагин можно будет включить снова.", confirmLabel: "Отключить" } : undefined}
        >
          <input type="hidden" name="enabled" value={settings.statusBannerEnabled ? "false" : "true"} />
          <Button size="sm" variant={settings.statusBannerEnabled ? "secondary" : "default"}>
            <Power data-icon="inline-start" aria-hidden="true" />{settings.statusBannerEnabled ? "Отключить плашку" : "Включить плашку"}
          </Button>
        </ConfirmActionForm>
      </header>
      <AdminFeedback searchParams={params} />

      <form action={saveStatusBannerPluginSettingsAction} className="flex flex-col gap-6">
        <section className="rounded-3xl border border-border/70 bg-card p-5 sm:p-7">
          <div className="flex items-center gap-3">
            <span className="flex size-11 items-center justify-center rounded-2xl bg-secondary text-secondary-foreground"><Clock3 aria-hidden="true" /></span>
            <div>
              <h2 className="font-display text-2xl">Показ и текст</h2>
              <p className="mt-1 text-sm leading-6 text-muted-foreground">Эти настройки действуют, только когда плагин включён.</p>
            </div>
          </div>
          <FieldGroup className="mt-5 grid gap-5 sm:grid-cols-2">
            <Field>
              <FieldLabel htmlFor="status-banner-mode">Когда показывать</FieldLabel>
              <select id="status-banner-mode" name="statusBannerMode" required defaultValue={mode} className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm">
                <option value="ALWAYS">Всегда</option>
                <option value="OPEN">Только когда ресторан открыт</option>
                <option value="CLOSED">Только когда ресторан закрыт</option>
              </select>
              <FieldDescription>Состояние определяется по расписанию и приёму заказов.</FieldDescription>
            </Field>
            <Field>
              <FieldLabel htmlFor="status-banner-text">Текст плашки</FieldLabel>
              <Input id="status-banner-text" name="statusBannerText" maxLength={180} defaultValue={settings.statusBannerText} placeholder="Пустое поле — автоматический статус" />
              <FieldDescription>Оставьте пустым, чтобы показывать текущий статус автоматически.</FieldDescription>
            </Field>
          </FieldGroup>
        </section>
        <Button type="submit" className="w-fit">Сохранить настройки плашки</Button>
      </form>
    </div>
  )
}
