import Link from "next/link"
import { ArrowLeft, ExternalLink, Power } from "lucide-react"
import { AdminFeedback } from "@/components/admin/admin-feedback"
import { ConfirmActionForm } from "@/components/admin/confirm-action-form"
import { Badge } from "@/components/ui/badge"
import { Button, buttonVariants } from "@/components/ui/button"
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { savePickupPluginSettingsAction, togglePickupPluginAction } from "@/app/admin/plugin-actions"
import { getAdminPath } from "@/lib/admin-path"
import { getTwoGisSearchUrl } from "@/lib/map-links"
import { getStoreContext } from "@/lib/storefront"

export const dynamic = "force-dynamic"

type SearchParams = Promise<{ error?: string; saved?: string; _notice?: string }>

export default async function PickupPluginPage({ searchParams }: { searchParams: SearchParams }) {
  const [params, context, adminPath] = await Promise.all([searchParams, getStoreContext(), getAdminPath()])
  const address = context.settings.address || context.delivery.restaurantAddress
  const pickupEnabled = context.delivery.pickupEnabled

  return (
    <div className="flex flex-col gap-7">
      <header className="flex flex-col items-start gap-4">
        <Link href={`${adminPath}/plugins`} className={buttonVariants({ variant: "ghost", size: "sm" })}>
          <ArrowLeft data-icon="inline-start" aria-hidden="true" />К списку плагинов
        </Link>
        <div className="flex flex-wrap items-center gap-3">
          <div>
            <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">ПЛАГИН ПОЛУЧЕНИЯ</p>
            <h1 className="font-display mt-2 text-4xl tracking-tight">Самовывоз</h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">Адрес будет показан покупателю при самовывозе и доступен по ссылке на 2ГИС. Он также используется как адрес ресторана для внешнего курьера.</p>
          </div>
          <Badge variant={pickupEnabled ? "secondary" : "outline"}>{pickupEnabled ? "Включён" : "Выключен"}</Badge>
        </div>
        <ConfirmActionForm
          action={togglePickupPluginAction}
          confirmation={pickupEnabled ? { title: "Отключить плагин «Самовывоз»?", description: "Покупатели не смогут выбрать самовывоз. Плагин можно будет включить снова.", confirmLabel: "Отключить" } : undefined}
        >
          <input type="hidden" name="enabled" value={pickupEnabled ? "false" : "true"} />
          <Button size="sm" variant={pickupEnabled ? "secondary" : "default"}>
            <Power data-icon="inline-start" aria-hidden="true" />{pickupEnabled ? "Отключить самовывоз" : "Включить самовывоз"}
          </Button>
        </ConfirmActionForm>
      </header>
      <AdminFeedback searchParams={params} />

      <form action={savePickupPluginSettingsAction} className="flex flex-col gap-5">
        <section className="rounded-3xl border border-border/70 bg-card p-5 sm:p-7">
          <h2 className="font-display text-2xl">Адрес ресторана</h2>
          <FieldGroup className="mt-5 max-w-2xl">
            <Field>
              <FieldLabel htmlFor="pickup-address">Город, улица и дом</FieldLabel>
              <Input id="pickup-address" name="address" required minLength={6} maxLength={300} defaultValue={address} placeholder="Город, улица, дом" />
              <FieldDescription>Этот адрес будет виден в оформлении заказа, в футере и в ссылке 2ГИС.</FieldDescription>
            </Field>
            <Field>
              <FieldLabel htmlFor="pickup-discount-percent">Скидка при самовывозе, %</FieldLabel>
              <Input id="pickup-discount-percent" name="pickupDiscountPercent" type="number" min={0} max={100} step={1} required defaultValue={context.delivery.pickupDiscountPercent} />
              <FieldDescription>Укажите целое число от 0 до 100. При 0 скидка не применяется.</FieldDescription>
            </Field>
          </FieldGroup>
          {address && (
            <a href={getTwoGisSearchUrl(address)} target="_blank" rel="noopener noreferrer" className={buttonVariants({ variant: "outline", size: "sm" })}>
              <ExternalLink data-icon="inline-start" aria-hidden="true" />Проверить адрес в 2ГИС
            </a>
          )}
        </section>
        <Button type="submit" className="w-fit">Сохранить настройки</Button>
      </form>
    </div>
  )
}
