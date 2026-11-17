import Link from "next/link"
import { ArrowLeft, Power } from "lucide-react"
import { savePaymentPluginSettingsAction, togglePaymentPluginAction } from "@/app/admin/plugin-actions"
import { AdminFeedback } from "@/components/admin/admin-feedback"
import { ConfirmActionForm } from "@/components/admin/confirm-action-form"
import { ImageUrlField } from "@/components/admin/image-fields"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button, buttonVariants } from "@/components/ui/button"
import { Field, FieldContent, FieldDescription, FieldGroup, FieldLabel, FieldLegend, FieldSet } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { getAdminPath } from "@/lib/admin-path"
import { hasPaymentInstructionContent } from "@/lib/payment-settings"
import { DEFAULT_PAYMENT_SETTINGS } from "@/lib/site-config"
import { prisma } from "@/lib/db"

export const dynamic = "force-dynamic"

type SearchParams = Promise<{ error?: string; saved?: string; _notice?: string }>

type PaymentOptionProps = {
  id: string
  name: string
  title: string
  description: string
  checked: boolean
}

function PaymentOption({ id, name, title, description, checked }: PaymentOptionProps) {
  return (
    <Field orientation="horizontal" className="items-start rounded-2xl border border-border/70 p-4">
      <input type="hidden" name={name} value="false" />
      <input id={id} name={name} type="checkbox" value="true" defaultChecked={checked} className="mt-1 size-4 shrink-0 accent-primary" />
      <FieldContent>
        <FieldLabel htmlFor={id}>{title}</FieldLabel>
        <FieldDescription>{description}</FieldDescription>
      </FieldContent>
    </Field>
  )
}

export default async function PaymentPluginPage({ searchParams }: { searchParams: SearchParams }) {
  const [params, savedPayment, delivery, adminPath] = await Promise.all([
    searchParams,
    prisma.paymentSettings.findUnique({ where: { id: "default" } }),
    prisma.deliverySettings.findUnique({ where: { id: "default" }, select: { deliveryEnabled: true, pickupEnabled: true } }),
    getAdminPath(),
  ])
  const payment = { ...DEFAULT_PAYMENT_SETTINGS, ...savedPayment }
  const hasInstruction = hasPaymentInstructionContent(payment)
  const enabled = payment.enabled

  return (
    <div className="flex flex-col gap-7">
      <header className="flex flex-col items-start gap-4">
        <Link href={`${adminPath}/plugins`} className={buttonVariants({ variant: "ghost", size: "sm" })}>
          <ArrowLeft data-icon="inline-start" aria-hidden="true" />К списку плагинов
        </Link>
        <div className="flex flex-wrap items-center gap-3">
          <div>
            <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">ПЛАГИН ОПЛАТЫ</p>
            <h1 className="font-display mt-2 text-4xl tracking-tight">Оплата наличными или переводом</h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">Настройте доступные способы отдельно для доставки и самовывоза, а также реквизиты и поведение инструкции после заказа.</p>
          </div>
          <Badge variant={enabled ? "secondary" : "outline"}>{enabled ? "Включён" : "Выключен"}</Badge>
        </div>
        <ConfirmActionForm
          action={togglePaymentPluginAction}
          confirmation={enabled ? { title: "Отключить плагин оплаты?", description: "Реквизиты и инструкции перестанут отображаться покупателям. Сохранённые настройки останутся и восстановятся при повторном включении.", confirmLabel: "Отключить" } : undefined}
        >
          <input type="hidden" name="enabled" value={enabled ? "false" : "true"} />
          <Button size="sm" variant={enabled ? "secondary" : "default"}>
            <Power data-icon="inline-start" aria-hidden="true" />{enabled ? "Отключить оплату" : "Включить оплату"}
          </Button>
        </ConfirmActionForm>
      </header>
      <AdminFeedback searchParams={params} />

      {!hasInstruction && <Alert>
        <AlertTitle>Инструкция пока не настроена</AlertTitle>
        <AlertDescription>Добавьте реквизит, QR-код или собственный текст. Пустое окно покупателю не показывается.</AlertDescription>
      </Alert>}

      <form action={savePaymentPluginSettingsAction} className="flex flex-col gap-6">
        <section className="rounded-3xl border border-border/70 bg-card p-5 sm:p-7">
          <FieldSet>
            <FieldLegend>Способы оплаты</FieldLegend>
            <FieldDescription>Для каждого активного способа получения оставьте включённым хотя бы один вариант оплаты.</FieldDescription>
            <div className="mt-2 grid gap-5 lg:grid-cols-2">
              <FieldSet>
                <FieldLegend variant="label">Оплата при доставке{delivery?.deliveryEnabled === false ? " · доставка выключена" : ""}</FieldLegend>
                <FieldGroup className="gap-3">
                  <PaymentOption id="delivery-cash" name="deliveryCashEnabled" title="Наличными" description="Оплата курьеру при получении." checked={payment.deliveryCashEnabled} />
                  <PaymentOption id="delivery-transfer" name="deliveryTransferEnabled" title="Переводом" description="Оплата по реквизитам или QR-коду." checked={payment.deliveryTransferEnabled} />
                </FieldGroup>
              </FieldSet>
              <FieldSet>
                <FieldLegend variant="label">Оплата при самовывозе{delivery?.pickupEnabled === false ? " · самовывоз выключен" : ""}</FieldLegend>
                <FieldGroup className="gap-3">
                  <PaymentOption id="pickup-cash" name="pickupCashEnabled" title="Наличными" description="Оплата при получении в ресторане." checked={payment.pickupCashEnabled} />
                  <PaymentOption id="pickup-transfer" name="pickupTransferEnabled" title="Переводом" description="Оплата по реквизитам или QR-коду." checked={payment.pickupTransferEnabled} />
                </FieldGroup>
              </FieldSet>
            </div>
          </FieldSet>
        </section>

        <section className="rounded-3xl border border-border/70 bg-card p-5 sm:p-7">
          <FieldSet>
            <FieldLegend>Реквизиты для перевода</FieldLegend>
            <FieldDescription>Каждое поле необязательное. Покупателю показываются только заполненные данные.</FieldDescription>
            <FieldGroup className="mt-2 grid gap-4 sm:grid-cols-2">
              <Field>
                <FieldLabel htmlFor="payment-bank-name">Название банка</FieldLabel>
                <Input id="payment-bank-name" name="bankName" maxLength={100} defaultValue={payment.bankName} />
              </Field>
              <Field>
                <FieldLabel htmlFor="payment-recipient-name">Получатель платежа</FieldLabel>
                <Input id="payment-recipient-name" name="recipientName" maxLength={140} defaultValue={payment.recipientName} />
              </Field>
              <Field>
                <FieldLabel htmlFor="payment-phone">Номер телефона для перевода</FieldLabel>
                <Input id="payment-phone" name="transferPhone" type="tel" maxLength={40} defaultValue={payment.transferPhone} />
              </Field>
              <Field>
                <FieldLabel htmlFor="payment-card">Номер банковской карты</FieldLabel>
                <Input id="payment-card" name="transferCardNumber" inputMode="numeric" maxLength={40} defaultValue={payment.transferCardNumber} />
              </Field>
              <Field className="sm:col-span-2">
                <FieldLabel htmlFor="payment-legacy-details">Прежние реквизиты</FieldLabel>
                <Input id="payment-legacy-details" name="transferDetails" maxLength={180} defaultValue={payment.transferDetails} />
                <FieldDescription>Сохранённое значение из старых настроек. Оно останется доступным, пока вы не очистите или не замените его.</FieldDescription>
              </Field>
              <Field className="sm:col-span-2">
                <FieldLabel>QR-код для оплаты</FieldLabel>
                <ImageUrlField name="qrCodeImage" initialUrl={payment.qrCodeImage ?? ""} label="QR-код для оплаты" previewAspect="mobile" />
              </Field>
            </FieldGroup>
          </FieldSet>
        </section>

        <section className="rounded-3xl border border-border/70 bg-card p-5 sm:p-7">
          <FieldSet>
            <FieldLegend>Инструкция и показ после заказа</FieldLegend>
            <FieldDescription>Инструкция также доступна покупателю из истории заказов, если заказ оформлен переводом.</FieldDescription>
            <FieldGroup className="mt-2">
              <Field>
                <FieldLabel htmlFor="payment-instructions">Дополнительный текст инструкции</FieldLabel>
                <Textarea id="payment-instructions" name="instructions" maxLength={500} defaultValue={payment.instructions} className="min-h-24" />
                <FieldDescription>Можно указать только этот текст, без телефона, карты или QR-кода.</FieldDescription>
              </Field>
              <Field orientation="horizontal" className="items-start rounded-2xl border border-border/70 p-4">
                <input type="hidden" name="showInstructions" value="false" />
                <input id="show-payment-instructions" type="checkbox" name="showInstructions" value="true" defaultChecked={payment.showInstructions} className="mt-1 size-4 shrink-0 accent-primary" />
                <FieldContent>
                  <FieldLabel htmlFor="show-payment-instructions">Автоматически показывать инструкцию после оформления</FieldLabel>
                  <FieldDescription>Влияет только на автоматическое открытие после заказа. Инструкция в истории заказов доступна независимо от этой настройки.</FieldDescription>
                </FieldContent>
              </Field>
            </FieldGroup>
          </FieldSet>
        </section>

        <Button type="submit" className="w-fit">Сохранить настройки оплаты</Button>
      </form>
    </div>
  )
}
