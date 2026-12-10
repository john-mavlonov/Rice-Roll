"use client"

import { useState, useTransition } from "react"
import { connectMax, discoverMaxGroup, saveMaxRecipients, subscribeMaxEvents, testMaxGroup } from "@/app/admin/notification-actions"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"

type Group = { id: string; title: string; selected: boolean; available: boolean }
export function MaxSettings({ botId, enabled, groups, webhookAvailable }: { webhookAvailable: boolean; botId: string | null; enabled: boolean; groups: Group[] }) {
  const [token, setToken] = useState("")
  const [message, setMessage] = useState("")
  const [pending, start] = useTransition()
  function run(action: () => Promise<string>, progress: string) {
    setMessage(progress)
    start(async () => {
      try { setMessage(await action()) }
      catch { setMessage("Операция не выполнена. Проверьте токен, доступ к MAX и права бота в группе.") }
    })
  }
  return <section className="space-y-4 rounded-3xl border border-border bg-card p-5 text-card-foreground sm:p-7">
    <h2 className="font-display text-2xl">MAX</h2>
    <label className="block text-sm">Токен бота
      <Input type="password" autoComplete="new-password" value={token} onChange={event => setToken(event.target.value)} placeholder={botId ? "Токен сохранён" : "Введите токен"} />
    </label>
    <Button disabled={pending || (!token && !botId)} variant="outline" onClick={() => run(async () => {
      const result = await connectMax(token)
      setToken("")
      return result
    }, "Проверяем подключение…")}>Проверить подключение</Button>
    {botId && <>
      <Button variant="outline" disabled={pending} onClick={() => run(discoverMaxGroup, "Добавьте бота в группу сейчас. Ожидаем до 45 секунд…")}>Привязать группу</Button>
      {webhookAvailable && <Button variant="outline" disabled={pending} onClick={() => run(subscribeMaxEvents, "Подключаем webhook…")}>Получать события постоянно</Button>}
      <p className="text-sm text-muted-foreground">Если бот уже в группе, удалите его и снова добавьте во время привязки.</p>
      <form key={botId + groups.map(g => g.id + g.selected).join(",") + enabled} className="space-y-3" onSubmit={event => {
        event.preventDefault()
        const data = new FormData(event.currentTarget)
        run(() => saveMaxRecipients(botId, data.getAll("groups").map(String), data.has("enabled")), "Сохраняем…")
      }}>
        <label className="flex items-center gap-2"><input type="checkbox" className="accent-primary" name="enabled" defaultChecked={enabled} />Отправлять заказы в MAX</label>
        {groups.map(group => <div key={group.id} className="flex flex-wrap items-center justify-between gap-2">
          <label><input type="checkbox" className="mr-2 accent-primary" name="groups" value={group.id} defaultChecked={group.selected} disabled={!group.available} />{group.title}{!group.available && " (недоступна)"}</label>
          <Button type="button" size="sm" variant="outline" disabled={pending || !group.available} onClick={() => run(() => testMaxGroup(group.id), "Отправляем тест…")}>Тестовый заказ</Button>
        </div>)}
        <Button type="submit" disabled={pending}>Сохранить получателей</Button>
      </form>
    </>}
    {message && <p role="status" className="text-sm text-muted-foreground">{message}</p>}
  </section>
}
