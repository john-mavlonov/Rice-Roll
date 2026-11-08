import Link from "next/link"
import { ArrowLeft, Power, Send } from "lucide-react"
import { updateIntegrationSettingsAction, updateTelegramContactUrlAction } from "@/app/admin/actions"
import { AdminFeedback } from "@/components/admin/admin-feedback"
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
  const enabled = integrations.telegramOrderNotificationsEnabled
  const configured = Boolean(integrations.telegramBotToken && integrations.telegramChatId)

  return (
    <div className="flex flex-col gap-7">
      <header className="flex flex-col items-start gap-4">
        <Link href={`${adminPath}/plugins`} className={buttonVariants({ variant: "ghost", size: "sm" })}>
          <ArrowLeft data-icon="inline-start" aria-hidden="true" />К списку плагинов
        </Link>
        <div className="flex flex-wrap items-center gap-3">
          <div>
            <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">ПЛАГИН УВЕДОМЛЕНИЙ</p>
            <h1 className="font-display mt-2 text-4xl tracking-tight">Telegram</h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">Когда плагин включён, новые заказы отправляются в выбранный Telegram-чат. Когда он выключен, автоматические и ручные уведомления не отправляются.</p>
          </div>
          <Badge variant={enabled ? "secondary" : "outline"}>{enabled ? "Включён" : "Выключен"}</Badge>
        </div>
        <form action={toggleTelegramPluginAction}>
          <input type="hidden" name="enabled" value={enabled ? "false" : "true"} />
          <Button size="sm" variant={enabled ? "secondary" : "default"}>
            <Power data-icon="inline-start" aria-hidden="true" />{enabled ? "Отключить Telegram" : "Включить Telegram"}
          </Button>
        </form>
      </header>
      <AdminFeedback searchParams={params} />

      <section className="rounded-3xl border border-border/70 bg-card p-5 sm:p-7">
        <h2 className="font-display text-2xl">Ссылка Telegram на витрине</h2>
        <p className="mt-2 text-sm leading-6 text-muted-foreground">Публичная ссылка отображается в контактах магазина независимо от того, включены ли уведомления о заказах.</p>
        <form action={updateTelegramContactUrlAction} className="mt-5 flex flex-col items-end gap-4 sm:flex-row">
          <Field className="w-full flex-1">
            <FieldLabel htmlFor="store-telegram-url">Ссылка на Telegram</FieldLabel>
            <Input id="store-telegram-url" name="telegramUrl" type="url" defaultValue={context.settings.telegramUrl ?? ""} maxLength={2048} placeholder="https://t.me/ваш_канал" />
          </Field>
          <Button type="submit" className="w-full sm:w-auto">Сохранить ссылку</Button>
        </form>
      </section>

      <form action={updateIntegrationSettingsAction} className="flex flex-col gap-6">
        <section className="rounded-3xl border border-border/70 bg-card p-5 sm:p-7">
          <div className="flex items-center gap-3">
            <span className="flex size-11 items-center justify-center rounded-2xl bg-secondary text-secondary-foreground"><Send aria-hidden="true" /></span>
            <div>
              <h2 className="font-display text-2xl">Подключение бота</h2>
              <p className="mt-1 text-sm leading-6 text-muted-foreground">Токен шифруется на сервере и не показывается после сохранения.</p>
            </div>
          </div>
          <FieldGroup className="mt-5 grid gap-5">
            <Field>
              <FieldLabel htmlFor="telegram-bot-token">Токен бота</FieldLabel>
              <Input id="telegram-bot-token" name="telegramBotToken" type="password" autoComplete="new-password" maxLength={256} placeholder={configured ? "Токен сохранён — оставьте пустым, чтобы не менять" : "Токен от BotFather"} />
              <FieldDescription>{configured ? "Сохранённый токен скрыт." : "Токен будет храниться только в зашифрованном виде."}</FieldDescription>
            </Field>
            <label className="flex items-center gap-2 text-xs text-muted-foreground"><input type="checkbox" name="clearTelegramBotToken" className="size-4" />Удалить сохранённый токен</label>
            <Field>
              <FieldLabel htmlFor="telegram-chat-id">Chat ID или @канал</FieldLabel>
              <Input id="telegram-chat-id" name="telegramChatId" defaultValue={integrations.telegramChatId ?? ""} maxLength={128} placeholder="Например, -1001234567890 или @restaurant_orders" />
              <FieldDescription>Бот должен иметь право отправлять сообщения в этот чат.</FieldDescription>
            </Field>
            <label className="flex items-center gap-2 text-xs text-muted-foreground"><input type="checkbox" name="clearTelegramChatId" className="size-4" />Очистить chat ID</label>
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-secondary/40 p-4">
              <p className="text-xs leading-5 text-muted-foreground">{configured ? "Бот настроен." : "Бот пока не подключён."} {enabled ? "Тестовое сообщение доступно при включённом плагине." : "Включите плагин, чтобы отправить тестовое сообщение."}</p>
              <TelegramTestButton configured={configured && enabled} />
            </div>
          </FieldGroup>
        </section>

        <section className="rounded-3xl border border-border/70 bg-card p-5 sm:p-7">
          <h2 className="font-display text-2xl">Шаблон уведомления о заказе</h2>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">Настройте поля, которые будут приходить вместе с новым заказом.</p>
          <div className="mt-5"><TelegramTemplateEditor initialTemplate={integrations.telegramOrderTemplate} storeName={context.settings.name} /></div>
        </section>
        <Button type="submit" className="w-fit">Сохранить настройки Telegram</Button>
      </form>
    </div>
  )
}
