import { MaxSettings } from "@/components/admin/max-settings"
import { prisma } from "@/lib/db"
import Link from "next/link"
import { ArrowLeft, Power, Send } from "lucide-react"
import { saveOrderTemplateAction, updateIntegrationSettingsAction } from "@/app/admin/actions"
import { AdminFeedback } from "@/components/admin/admin-feedback"
import { ConfirmActionForm } from "@/components/admin/confirm-action-form"
import { TelegramTemplateEditor } from "@/components/admin/telegram-template-editor"
import { TelegramTestButton } from "@/components/admin/telegram-test-button"
import { Badge } from "@/components/ui/badge"
import { Button, buttonVariants } from "@/components/ui/button"
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { toggleTelegramPluginAction } from "@/app/admin/plugin-actions"
import { getAdminPath } from "@/lib/admin-path"
import { getIntegrationConfig } from "@/lib/integrations"
import { getStoreContext } from "@/lib/storefront"

export const dynamic = "force-dynamic"

type SearchParams = Promise<{ error?: string; saved?: string; _notice?: string }>

export default async function TelegramPluginPage({ searchParams }: { searchParams: SearchParams }) {
  const [params, integrations, context, adminPath] = await Promise.all([
    searchParams,
    getIntegrationConfig(),
    getStoreContext(),
    getAdminPath(),
  ])
  const max = await prisma.integrationSettings.findUnique({ where: { id: "default" }, select: { maxBotId: true, maxEnabled: true } })
  const groups = max?.maxBotId ? await prisma.maxRecipient.findMany({ where: { botId: max.maxBotId }, select: { id: true, title: true, available: true, selected: true }, orderBy: { title: "asc" } }) : []
  const enabled = integrations.telegramOrderNotificationsEnabled
  const workerConfigured = Boolean(integrations.telegramWorkerUrl && integrations.telegramWorkerSecret)
  const transportConfigured = integrations.telegramTransport === "DIRECT" || workerConfigured
  const configured = Boolean(integrations.telegramBotToken && integrations.telegramChatId && transportConfigured)

  return (
    <div className="flex flex-col gap-7">
      <header className="flex flex-col items-start gap-4">
        <Link href={`${adminPath}/plugins`} className={buttonVariants({ variant: "ghost", size: "sm" })}>
          <ArrowLeft data-icon="inline-start" aria-hidden="true" />К списку плагинов
        </Link>
        <div className="flex flex-wrap items-center gap-3">
          <div>
            <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">ПЛАГИН УВЕДОМЛЕНИЙ</p>
            <h1 className="font-display mt-2 text-4xl tracking-tight">Уведомления о заказах</h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">Один шаблон для Telegram и MAX. Получателей можно настроить отдельно.</p>
          </div>
          <Badge variant={enabled ? "secondary" : "outline"}>{enabled ? "Telegram включён" : "Telegram выключен"}</Badge>
        </div>
        <ConfirmActionForm
          action={toggleTelegramPluginAction}
          confirmation={enabled ? { title: "Отключить плагин «Telegram»?", description: "Уведомления о новых заказах перестанут отправляться. Плагин можно будет включить снова.", confirmLabel: "Отключить" } : undefined}
        >
          <input type="hidden" name="enabled" value={enabled ? "false" : "true"} />
          <Button size="sm" variant={enabled ? "secondary" : "default"}>
            <Power data-icon="inline-start" aria-hidden="true" />{enabled ? "Отключить Telegram" : "Включить Telegram"}
          </Button>
        </ConfirmActionForm>
      </header>
      <AdminFeedback searchParams={params} />

      <form action={updateIntegrationSettingsAction} className="flex flex-col gap-6">
        <section className="rounded-3xl border border-border/70 bg-card p-5 sm:p-7">
          <div className="flex items-center gap-3">
            <span className="flex size-11 items-center justify-center rounded-2xl bg-secondary text-secondary-foreground"><Send aria-hidden="true" /></span>
            <div>
              <h2 className="font-display text-2xl">Telegram</h2>
              <p className="mt-1 text-sm leading-6 text-muted-foreground">Токен хранится в зашифрованном виде и виден только в защищённой админке.</p>
            </div>
          </div>
          <FieldGroup className="mt-5 grid gap-5">
            <Field>
              <FieldLabel htmlFor="telegram-bot-token">Токен бота</FieldLabel>
              <Input id="telegram-bot-token" name="telegramBotToken" type="text" autoComplete="off" spellCheck={false} defaultValue={integrations.telegramBotToken ?? ""} maxLength={256} placeholder="Токен от BotFather" />
              <FieldDescription>Пустое поле при сохранении удалит токен. Он хранится в базе зашифрованным.</FieldDescription>
            </Field>
            <Field>
              <FieldLabel htmlFor="telegram-chat-id">Chat ID или @канал</FieldLabel>
              <Input id="telegram-chat-id" name="telegramChatId" defaultValue={integrations.telegramChatId ?? ""} maxLength={128} placeholder="Например, -1001234567890 или @restaurant_orders" />
              <FieldDescription>Бот должен иметь право отправлять сообщения в этот чат. Оставьте поле пустым и сохраните, чтобы удалить ID.</FieldDescription>
            </Field>
            <Field>
              <FieldLabel htmlFor="telegram-transport">Способ отправки</FieldLabel>
              <select id="telegram-transport" name="telegramTransport" defaultValue={integrations.telegramTransport} className="flex h-10 w-full rounded-xl border border-input bg-background px-3 py-2 text-sm text-foreground">
                <option value="DIRECT">Напрямую в Telegram</option>
                <option value="CLOUDFLARE_WORKER">Через Cloudflare Worker</option>
              </select>
              <FieldDescription>Прямой режим остаётся текущим способом. Cloudflare нужен, если сервер не может подключиться к Telegram.</FieldDescription>
            </Field>
            <Field>
              <FieldLabel htmlFor="telegram-worker-url">URL Cloudflare Worker</FieldLabel>
              <Input id="telegram-worker-url" name="telegramWorkerUrl" type="url" autoComplete="url" spellCheck={false} defaultValue={integrations.telegramWorkerUrl ?? ""} maxLength={256} placeholder="https://имя.аккаунт.workers.dev" />
              <FieldDescription>Заполняйте для режима Cloudflare. Используйте Worker со скриптом из файла cloudflare/telegram-worker.js.</FieldDescription>
            </Field>
            <Field>
              <FieldLabel htmlFor="telegram-worker-secret">Секрет Worker (CHECK_SECRET)</FieldLabel>
              <Input id="telegram-worker-secret" name="telegramWorkerSecret" type="password" autoComplete="new-password" spellCheck={false} maxLength={256} placeholder={integrations.telegramWorkerSecret ? "Секрет сохранён; пустое поле оставит его без изменений" : "Введите общий секрет Worker"} />
              <FieldDescription>Должен совпадать с CHECK_SECRET в Cloudflare Worker. Хранится зашифрованным; токен бота передаётся Worker только по HTTPS.</FieldDescription>
            </Field>
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-secondary/40 p-4">
              <p className="text-xs leading-5 text-muted-foreground">{configured ? "Бот настроен." : "Бот пока не подключён."} {enabled ? "Тестовое сообщение доступно при включённом плагине." : "Включите плагин, чтобы отправить тестовое сообщение."}</p>
              <TelegramTestButton connectionOnly configured={configured} />
              <TelegramTestButton configured={configured && enabled} />
            </div>
          </FieldGroup>
        </section>

        <Button type="submit" className="w-fit">Сохранить настройки Telegram</Button>
      </form>

      <form action={saveOrderTemplateAction} className="space-y-4">
        <section className="rounded-3xl border border-border/70 bg-card p-5 sm:p-7">
          <h2 className="font-display text-2xl">Шаблон уведомления о заказе</h2>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">Настройте поля, которые будут приходить вместе с новым заказом.</p>
          <div className="mt-5"><TelegramTemplateEditor initialTemplate={integrations.telegramOrderTemplate} storeName={context.settings.name} /></div>
        </section>
        <Button type="submit" className="w-fit">Сохранить общий шаблон</Button>
      </form>
      <MaxSettings webhookAvailable={Boolean(process.env.MAX_WEBHOOK_SECRET && process.env.NEXT_PUBLIC_SITE_URL?.startsWith("https://"))} botId={max?.maxBotId ?? null} enabled={max?.maxEnabled ?? false} groups={groups} />
    </div>
  )
}
