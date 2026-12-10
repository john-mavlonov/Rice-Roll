"use client"

import { useState } from "react"
import { Field, FieldLabel, FieldDescription } from "@/components/ui/field"
import { Input } from "@/components/ui/input"

export function TelegramTransportFields({ transport, workerUrl, hasSecret }: {
  transport: string; workerUrl: string | null; hasSecret: boolean
}) {
  const [mode, setMode] = useState(transport)
  const useWorker = mode === "CLOUDFLARE_WORKER"

  return <>
    <Field>
      <FieldLabel htmlFor="telegram-transport">Способ отправки</FieldLabel>
      <select id="telegram-transport" name="telegramTransport" value={mode} onChange={e => setMode(e.target.value)}
        className="h-10 w-full rounded-xl border border-input bg-background px-3 text-sm text-foreground">
        <option value="DIRECT">Напрямую в Telegram</option>
        <option value="CLOUDFLARE_WORKER">Через Cloudflare Worker</option>
      </select>
    </Field>
    <fieldset hidden={!useWorker} disabled={!useWorker} className="min-w-0 space-y-5">
      <Field>
        <FieldLabel htmlFor="telegram-worker-url">URL Cloudflare Worker</FieldLabel>
        <Input id="telegram-worker-url" name="telegramWorkerUrl" type="url" required spellCheck={false}
          defaultValue={workerUrl ?? ""} maxLength={256} placeholder="https://имя.аккаунт.workers.dev" />
      </Field>
      <Field>
        <FieldLabel htmlFor="telegram-worker-secret">Секрет Worker (CHECK_SECRET)</FieldLabel>
        <Input id="telegram-worker-secret" name="telegramWorkerSecret" type="password" autoComplete="new-password"
          required={!hasSecret} minLength={32} maxLength={256} placeholder={hasSecret ? "Секрет сохранён" : "Введите общий секрет Worker"} />
        <FieldDescription>{hasSecret ? "Оставьте поле пустым, чтобы сохранить текущий секрет." : "Введите тот же секрет, что и в Cloudflare Worker (от 32 символов)."}</FieldDescription>
      </Field>
    </fieldset>
  </>
}
