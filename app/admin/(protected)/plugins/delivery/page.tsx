import Link from "next/link"
import { ArrowLeft, Power } from "lucide-react"
import { AdminFeedback } from "@/components/admin/admin-feedback"
import { ConfirmActionForm } from "@/components/admin/confirm-action-form"
import { DeliveryZoneMap } from "@/components/admin/delivery-zone-map"
import { YandexTestButton } from "@/components/admin/yandex-test-button"
import { Badge } from "@/components/ui/badge"
import { Button, buttonVariants } from "@/components/ui/button"
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { saveDeliveryPluginSettingsAction, toggleDeliveryPluginAction } from "@/app/admin/plugin-actions"
import { getAdminPath } from "@/lib/admin-path"
import { getIntegrationConfig } from "@/lib/integrations"
import { getStoreContext } from "@/lib/storefront"

export const dynamic = "force-dynamic"

type SearchParams = Promise<{ error?: string; saved?: string; _notice?: string }>

export default async function DeliveryPluginPage({ searchParams }: { searchParams: SearchParams }) {
  const [params, context, integrations, adminPath] = await Promise.all([
    searchParams,
    getStoreContext(),
    getIntegrationConfig(),
    getAdminPath(),
  ])
  const { delivery } = context
  const deliveryEnabled = delivery.deliveryEnabled
  const geocoderConfigured = Boolean(integrations.yandexGeocoderApiKey)

  return (
    <div className="flex flex-col gap-7">
      <header className="flex flex-col items-start gap-4">
        <Link href={`${adminPath}/plugins`} className={buttonVariants({ variant: "ghost", size: "sm" })}>
          <ArrowLeft data-icon="inline-start" aria-hidden="true" />К списку плагинов
        </Link>
        <div className="flex flex-wrap items-center gap-3">
          <div>
            <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">ПЛАГИН ПОЛУЧЕНИЯ</p>
            <h1 className="font-display mt-2 text-4xl tracking-tight">Доставка</h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">В пределах зоны действует фиксированная стоимость. За её пределами покупатель сам вызывает курьера на адрес ресторана.</p>
          </div>
          <Badge variant={deliveryEnabled ? "secondary" : "outline"}>{deliveryEnabled ? "Включён" : "Выключен"}</Badge>
        </div>
        <ConfirmActionForm
          action={toggleDeliveryPluginAction}
          confirmation={deliveryEnabled ? { title: "Отключить плагин «Доставка»?", description: "Покупатели не смогут выбрать доставку. Плагин можно будет включить снова.", confirmLabel: "Отключить" } : undefined}
        >
          <input type="hidden" name="enabled" value={deliveryEnabled ? "false" : "true"} />
          <Button size="sm" variant={deliveryEnabled ? "secondary" : "default"}>
            <Power data-icon="inline-start" aria-hidden="true" />{deliveryEnabled ? "Отключить доставку" : "Включить доставку"}
          </Button>
        </ConfirmActionForm>
      </header>
      <AdminFeedback searchParams={params} />

      <form action={saveDeliveryPluginSettingsAction} className="flex flex-col gap-6">
        <section className="rounded-3xl border border-border/70 bg-card p-5 sm:p-7">
          <h2 className="font-display text-2xl">Зона доставки</h2>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">Выберите центр и радиус. Если адрес покупателя окажется дальше, заказ оформится без тарифа за километры — покупатель отдельно закажет курьера до ресторана.</p>
          <div className="mt-5"><DeliveryZoneMap initialLatitude={delivery.latitude} initialLongitude={delivery.longitude} initialRadiusKm={Number(delivery.radiusKm)} /></div>
        </section>

        <section className="rounded-3xl border border-border/70 bg-card p-5 sm:p-7">
          <h2 className="font-display text-2xl">Стоимость в зоне</h2>
          <FieldGroup className="mt-5 grid gap-4 sm:grid-cols-2">
            <Field>
              <FieldLabel htmlFor="deliveryFee">Фиксированная стоимость доставки, ₽</FieldLabel>
              <Input id="deliveryFee" name="deliveryFee" type="number" min={0} max={99999999} step="0.01" required defaultValue={delivery.deliveryFee} />
              <FieldDescription>Одна сумма для всех адресов внутри радиуса; цена за километр не используется.</FieldDescription>
            </Field>
            <Field>
              <FieldLabel htmlFor="minimumOrder">Сумма для бесплатной доставки, ₽</FieldLabel>
              <Input id="minimumOrder" name="minimumOrder" type="number" min={0} max={99999999} step="0.01" required defaultValue={delivery.minimumOrder} />
              <FieldDescription>Порог применяется только внутри зоны доставки.</FieldDescription>
            </Field>
            <Field>
              <FieldLabel htmlFor="minimumDeliveryOrder">Минимальная сумма заказа для доставки в зоне, ₽</FieldLabel>
              <Input id="minimumDeliveryOrder" name="minimumDeliveryOrder" type="number" min={0} max={99999999} step="0.01" required defaultValue={delivery.minimumDeliveryOrder} />
              <FieldDescription>Считается по стоимости блюд без доставки. Ниже порога заказ в зоне не оформляется. Вне зоны ограничение не действует — покупатель сам заказывает и оплачивает курьера. 0 отключает минимум.</FieldDescription>
            </Field>
          </FieldGroup>
          <label className="mt-5 flex items-start gap-3 rounded-2xl border border-border/70 p-4 text-sm">
            <input type="checkbox" name="freeDeliveryThresholdEnabled" defaultChecked={delivery.freeDeliveryThresholdEnabled} className="mt-1 size-4 shrink-0 accent-[var(--store-primary)]" />
            <span><strong>Бесплатно от суммы заказа</strong><span className="mt-1 block text-xs leading-5 text-muted-foreground">За пределами зоны доставка всегда организуется и оплачивается покупателем отдельно.</span></span>
          </label>
        </section>

        <section className="rounded-3xl border border-border/70 bg-card p-5 sm:p-7">
          <h2 className="font-display text-2xl">Проверка адреса</h2>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">Ключ Яндекс Геокодера нужен для определения, входит ли адрес покупателя в радиус. Ключ хранится зашифрованным и не отображается после сохранения.</p>
          <FieldGroup className="mt-5 max-w-2xl">
            <Field>
              <FieldLabel htmlFor="yandex-geocoder-api-key">API-ключ Яндекса</FieldLabel>
              <Input id="yandex-geocoder-api-key" name="yandexGeocoderApiKey" type="password" autoComplete="new-password" maxLength={256} placeholder={geocoderConfigured ? "Ключ сохранён — оставьте пустым, чтобы не менять" : "Вставьте API-ключ"} />
              <FieldDescription>{geocoderConfigured ? "Ключ настроен." : "Без ключа адрес будет проверен сотрудником вручную."}</FieldDescription>
            </Field>
          </FieldGroup>
          <label className="mt-4 flex items-center gap-2 text-xs text-muted-foreground"><input type="checkbox" name="clearYandexGeocoderApiKey" className="size-4" />Удалить сохранённый ключ</label>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <YandexTestButton configured={geocoderConfigured} />
            <Link href={`${adminPath}/plugins/pickup`} className={buttonVariants({ variant: "link", size: "sm" })}>Адрес ресторана настраивается в плагине «Самовывоз»</Link>
          </div>
        </section>

        <Button type="submit" className="w-fit">Сохранить настройки доставки</Button>
      </form>
    </div>
  )
}
