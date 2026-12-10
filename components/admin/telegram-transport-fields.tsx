"use client"

import { useEffect, useState } from "react"
import { Field, FieldLabel, FieldDescription } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { TelegramTestButton } from "@/components/admin/telegram-test-button"

type WorkerRow = { id: string; name: string; provider: string; url: string; enabled: boolean; hasSecret: boolean; secret: string }
const providers = ["Cloudflare", "Fastly", "Netlify", "Supabase", "EdgeOne", "Vercel", "Custom"]
const selectClass = "h-10 w-full rounded-xl border border-input bg-background px-3 text-sm text-foreground"

function createLocalWorkerId() {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return "new-" + crypto.randomUUID()
  }
  return "new-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 10)
}

export function TelegramTransportFields({ transport, workers, strategy, configured, notificationsEnabled }: {
  transport: string; workers: Omit<WorkerRow,"secret">[]; strategy: string; configured: boolean; notificationsEnabled: boolean
}) {
  const [mode, setMode] = useState(transport)
  const [selection, setSelection] = useState(strategy)
  const [rows, setRows] = useState<WorkerRow[]>(() => workers.map(w => ({ ...w, secret: "" })))
  const workersSignature = JSON.stringify(workers)
  useEffect(() => {
    setMode(transport)
    setSelection(strategy)
    setRows(workers.map(w => ({ ...w, secret: "" })))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [transport, strategy, workersSignature])
  const patch = (id: string, value: Partial<WorkerRow>) => setRows(old => old.map(w => w.id === id ? { ...w, ...value } : w))
  const move = (index: number, offset: number) => setRows(old => {
    const next = [...old]; const target = index + offset
    if (target >= 0 && target < next.length) [next[index], next[target]] = [next[target], next[index]]
    return next
  })
  const add = (source?: WorkerRow) => setRows(old => [...old, {
    id: createLocalWorkerId(), name: source ? source.name + " (копия)" : "", provider: source?.provider ?? "Cloudflare",
    url: "", enabled: true, hasSecret: false, secret: "",
  }])
  const dirty = mode !== transport || selection !== strategy || JSON.stringify(rows) !== JSON.stringify(workers.map(w => ({ ...w, secret: "" })))
  return <>
    <Field>
      <FieldLabel htmlFor="telegram-transport">Способ отправки</FieldLabel>
      <select id="telegram-transport" name="telegramTransport" className={selectClass} value={mode} onChange={e => setMode(e.target.value)}>
        <option value="DIRECT">Напрямую в Telegram</option>
        <option value="CLOUDFLARE_WORKER">Через пул Worker</option>
      </select>
    </Field>
    {mode === "CLOUDFLARE_WORKER" && <input type="hidden" name="telegramWorkers" value={JSON.stringify({ strategy: selection, workers: rows.map(({ hasSecret, ...row }) => row) })} />}
    {mode === "CLOUDFLARE_WORKER" && <div className="space-y-4 rounded-2xl border border-border p-4">
      <Field>
        <FieldLabel htmlFor="telegram-strategy">Стратегия переключения</FieldLabel>
        <select id="telegram-strategy" className={selectClass} value={selection} onChange={e => setSelection(e.target.value)}>
          <option value="PROVIDER">Сначала другой провайдер</option>
          <option value="PRIORITY">По порядку в списке</option>
        </select>
        <FieldDescription>После подтверждённой ошибки система пробует следующий маршрут. При неопределённой доставке повтор автоматически не выполняется.</FieldDescription>
      </Field>
      <p className="text-sm text-muted-foreground">Всего: {rows.length} · Включено: {rows.filter(w => w.enabled).length}. Приоритет — порядок сверху вниз. Проверка использует сохранённые настройки.</p>
      {rows.map((w, index) => {
        const saved = workers.find(x => x.id === w.id)
        return <div key={w.id} className="space-y-3 rounded-xl border border-border bg-background p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="flex items-center gap-2 text-sm font-medium"><input type="checkbox" checked={w.enabled} onChange={e => patch(w.id, { enabled: e.target.checked })} className="size-4 accent-primary" /> #{index + 1} · {w.name || "Новый Worker"}</label>
            <div className="flex flex-wrap gap-1">
              <Button type="button" size="sm" variant="outline" disabled={!index} onClick={() => move(index, -1)} aria-label="Повысить приоритет">↑</Button>
              <Button type="button" size="sm" variant="outline" disabled={index === rows.length - 1} onClick={() => move(index, 1)} aria-label="Понизить приоритет">↓</Button>
              <Button type="button" size="sm" variant="outline" onClick={() => add(w)}>Копировать</Button>
              <Button type="button" size="sm" variant="outline" onClick={() => setRows(old => old.filter(x => x.id !== w.id))}>Удалить</Button>
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field><FieldLabel htmlFor={w.id + "-name"}>Название</FieldLabel><Input id={w.id + "-name"} required maxLength={100} value={w.name} onChange={e => patch(w.id,{ name:e.target.value })} /></Field>
            <Field><FieldLabel htmlFor={w.id + "-provider"}>Провайдер</FieldLabel><select id={w.id + "-provider"} className={selectClass} value={w.provider} onChange={e => patch(w.id,{provider:e.target.value})}>{providers.map(p => <option key={p}>{p}</option>)}</select></Field>
            <Field className="sm:col-span-2"><FieldLabel htmlFor={w.id + "-url"}>HTTPS URL endpoint</FieldLabel><Input id={w.id + "-url"} required type="url" maxLength={512} value={w.url} onChange={e => patch(w.id,{url:e.target.value})} placeholder="https://example.workers.dev/telegram" /></Field>
            <Field className="sm:col-span-2"><FieldLabel htmlFor={w.id + "-secret"}>Секрет CHECK_SECRET</FieldLabel><Input id={w.id + "-secret"} type="password" autoComplete="new-password" minLength={32} maxLength={256} required={!saved?.hasSecret || saved.url !== w.url} value={w.secret} onChange={e => patch(w.id,{secret:e.target.value})} placeholder={saved?.hasSecret ? "Секрет сохранён" : "От 32 символов"} /><FieldDescription>При смене адреса укажите ключ повторно. Сохранённые ключи не передаются в браузер.</FieldDescription></Field>
          </div>
          {saved && <div className="flex flex-wrap gap-2"><TelegramTestButton workerId={w.id} connectionOnly configured={configured && !dirty && saved.hasSecret} /><TelegramTestButton workerId={w.id} configured={configured && notificationsEnabled && !dirty && saved.hasSecret} /></div>}
        </div>
      })}
      <Button type="button" variant="outline" onClick={() => add()}>+ Добавить Worker</Button>
      <FieldDescription>Для собственного домена добавьте его в TELEGRAM_WORKER_ALLOWED_HOSTS на сервере. Используйте только доверенные Worker: они получают токен бота и сообщение.</FieldDescription>
      {dirty && <p className="text-sm text-muted-foreground">Сохраните изменения перед проверкой подключения.</p>}
    </div>}
  </>
}
