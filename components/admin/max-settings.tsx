"use client"

import { useState, useTransition } from "react"
import { connectMax, discoverMaxGroup, linkMaxChat, saveMaxRecipients, subscribeMaxEvents, testMaxGroup } from "@/app/admin/notification-actions"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"

type Group = { id: string; chatId: string; title: string; selected: boolean; available: boolean }
export function MaxSettings({ botId, groups, webhookAvailable }: { webhookAvailable: boolean; botId: string | null; groups: Group[] }) {
  const [token, setToken] = useState("")
  const [chatId, setChatId] = useState("")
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
    <div className="space-y-3 border-t border-border pt-5">
      <h3 className="text-lg font-semibold">Подключённые группы ({groups.length})</h3>
      <p className="text-sm text-muted-foreground">Отметьте все группы, куда должны приходить реальные заказы. Тест можно отправить в любую доступную группу.</p>
      {groups.length === 0 ? <p className="rounded-xl border border-dashed border-border p-4 text-sm">
        {botId ? "Пока нет групп. Привяжите первую группу ниже." : "Подключите бота, чтобы привязать группы."}
      </p> : <form key={JSON.stringify([botId, groups])} className="space-y-3" onSubmit={event => {
        event.preventDefault()
        if (!botId) return
        const ids = new FormData(event.currentTarget).getAll("groups").map(String)
        run(() => saveMaxRecipients(botId, ids), "Сохраняем…")
      }}>
        <ul className="divide-y divide-border rounded-xl border border-border">
          {groups.map(group => <li key={group.id} className="flex flex-wrap items-center justify-between gap-3 p-3">
            <label className="flex min-w-0 items-center gap-3">
              <input type="checkbox" className="size-5 accent-primary" name="groups" value={group.id} defaultChecked={group.selected && group.available} disabled={pending || !group.available} />
              <span><strong className="block break-words">{group.title}</strong><small className="text-muted-foreground">ID {group.chatId}{!group.available && " · Бот удалён"}</small></span>
            </label>
            <Button type="button" size="sm" variant="outline" disabled={pending || !group.available} onClick={() => run(() => testMaxGroup(group.id), "Отправляем тест…")}>Тестовый заказ</Button>
          </li>)}
        </ul>
        <Button type="submit" disabled={pending}>Сохранить получателей</Button>
      </form>}
    </div>
    {botId && <div className="space-y-3 border-t border-border pt-5">
      <h3 className="text-lg font-semibold">Привязать группу</h3>
      <p className="text-sm text-muted-foreground">Начните поиск и добавьте бота в группу. Если бот уже там, можно указать ID группы.</p>
      <Button variant="outline" disabled={pending} onClick={() => run(discoverMaxGroup, "Ищем группы. Добавьте бота в группу…")}>Найти добавленные группы</Button>
      <form className="flex flex-wrap items-end gap-2" onSubmit={event => {
        event.preventDefault()
        run(async () => { const result = await linkMaxChat(chatId); setChatId(""); return result }, "Проверяем группу…")
      }}>
        <label className="text-sm">ID группы<Input value={chatId} onChange={event => setChatId(event.target.value)} placeholder="-123456789" required pattern="-?[0-9]{1,20}" /></label>
        <Button type="submit" variant="outline" disabled={pending || !chatId.trim()}>Добавить по ID</Button>
      </form>
      {webhookAvailable && <Button variant="outline" disabled={pending} onClick={() => run(subscribeMaxEvents, "Подключаем webhook…")}>Получать события постоянно</Button>}
    </div>}
    {message && <p role="status" className="rounded-xl bg-muted p-3 text-sm text-foreground">{message}</p>}
  </section>
}
