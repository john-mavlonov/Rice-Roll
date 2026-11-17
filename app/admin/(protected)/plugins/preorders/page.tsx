import Link from "next/link"
import { ArrowLeft, Power } from "lucide-react"
import { AdminFeedback } from "@/components/admin/admin-feedback"
import { ConfirmActionForm } from "@/components/admin/confirm-action-form"
import { Badge } from "@/components/ui/badge"
import { Button, buttonVariants } from "@/components/ui/button"
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field"
import { savePreordersPluginSettingsAction, togglePreordersPluginAction } from "@/app/admin/plugin-actions"
import { getAdminPath } from "@/lib/admin-path"
import { PREORDER_LEAD_TIME_OPTIONS } from "@/lib/schedule"
import { getStoreContext } from "@/lib/storefront"

export const dynamic = "force-dynamic"

type SearchParams = Promise<{ error?: string; saved?: string; _notice?: string }>

export default async function PreordersPluginPage({ searchParams }: { searchParams: SearchParams }) {
  const [params, context, adminPath] = await Promise.all([searchParams, getStoreContext(), getAdminPath()])
  const { settings } = context
  const enabled = settings.preordersEnabled

  return (
    <div className="flex flex-col gap-7">
      <header className="flex flex-col items-start gap-4">
        <Link href={`${adminPath}/plugins`} className={buttonVariants({ variant: "ghost", size: "sm" })}>
          <ArrowLeft data-icon="inline-start" aria-hidden="true" />К списку плагинов
        </Link>
        <div className="flex flex-wrap items-center gap-3">
          <div>
            <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">ПЛАГИН ОФОРМЛЕНИЯ</p>
            <h1 className="font-display mt-2 text-4xl tracking-tight">Предзаказ</h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">Когда плагин включён, покупатель может выбрать дату и время; когда выключен, выбор предзаказа не показывается.</p>
          </div>
          <Badge variant={enabled ? "secondary" : "outline"}>{enabled ? "Включён" : "Выключен"}</Badge>
        </div>
        <ConfirmActionForm
          action={togglePreordersPluginAction}
          confirmation={enabled ? { title: "Отключить плагин «Предзаказ»?", description: "Покупатели не смогут выбрать дату и время предзаказа. Плагин можно будет включить снова.", confirmLabel: "Отключить" } : undefined}
        >
          <input type="hidden" name="enabled" value={enabled ? "false" : "true"} />
          <Button size="sm" variant={enabled ? "secondary" : "default"}>
            <Power data-icon="inline-start" aria-hidden="true" />{enabled ? "Отключить предзаказ" : "Включить предзаказ"}
          </Button>
        </ConfirmActionForm>
      </header>
      <AdminFeedback searchParams={params} />

      <form action={savePreordersPluginSettingsAction} className="flex flex-col gap-6">
        <section className="rounded-3xl border border-border/70 bg-card p-5 sm:p-7">
          <h2 className="font-display text-2xl">Интервалы и время подготовки</h2>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">Настройки применяются к доставке и самовывозу отдельно. Предзаказ доступен только в дни и часы работы ресторана.</p>
          <FieldGroup className="mt-5 max-w-2xl">
            <Field>
              <FieldLabel htmlFor="preorderIntervalMinutes">Шаг времени</FieldLabel>
              <select id="preorderIntervalMinutes" name="preorderIntervalMinutes" defaultValue={settings.preorderIntervalMinutes} className="flex h-10 w-full rounded-xl border border-input bg-background px-3 py-2 text-sm text-foreground">
                <option value={10}>Каждые 10 минут</option><option value={15}>Каждые 15 минут</option><option value={30}>Каждые 30 минут</option>
              </select>
              <FieldDescription>С этим шагом покупатель сможет выбрать время.</FieldDescription>
            </Field>
            <Field>
              <FieldLabel htmlFor="deliveryPreorderLeadMinutes">Минимум до доставки</FieldLabel>
              <select id="deliveryPreorderLeadMinutes" name="deliveryPreorderLeadMinutes" defaultValue={settings.deliveryPreorderLeadMinutes} className="flex h-10 w-full rounded-xl border border-input bg-background px-3 py-2 text-sm text-foreground">
                {PREORDER_LEAD_TIME_OPTIONS.map((minutes) => <option key={minutes} value={minutes}>{minutes === 0 ? "Без дополнительного ожидания" : `${minutes} минут`}</option>)}
              </select>
              <FieldDescription>Ближайший слот учитывает время приготовления и доставки.</FieldDescription>
            </Field>
            <Field>
              <FieldLabel htmlFor="pickupPreorderLeadMinutes">Минимум до самовывоза</FieldLabel>
              <select id="pickupPreorderLeadMinutes" name="pickupPreorderLeadMinutes" defaultValue={settings.pickupPreorderLeadMinutes} className="flex h-10 w-full rounded-xl border border-input bg-background px-3 py-2 text-sm text-foreground">
                {PREORDER_LEAD_TIME_OPTIONS.map((minutes) => <option key={minutes} value={minutes}>{minutes === 0 ? "Без дополнительного ожидания" : `${minutes} минут`}</option>)}
              </select>
              <FieldDescription>Для самовывоза можно задать отдельный срок подготовки.</FieldDescription>
            </Field>
          </FieldGroup>
        </section>
        <Button type="submit" className="w-fit">Сохранить настройки предзаказа</Button>
      </form>
    </div>
  )
}
