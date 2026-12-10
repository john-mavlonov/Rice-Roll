"use client"

import { useState, useTransition } from "react"
import { connectMax, discoverMaxGroup, linkMaxChat, saveMaxRecipients, subscribeMaxEvents, testMaxGroup, type MaxActionResult } from "@/app/admin/notification-actions"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"

type Group = { id: string; chatId: string; title: string; selected: boolean; available: boolean }
export function MaxSettings({ botId, groups, webhookAvailable }: { webhookAvailable: boolean; botId: string | null; groups: Group[] }) {
  const [token, setToken] = useState("")
  const [chatId, setChatId] = useState("")
  const [testId, setTestId] = useState("")
  const available = groups.filter(group => group.available)
  const target = available.find(group => group.id === testId) ?? (available.length === 1 ? available[0] : undefined)
  const [message, setMessage] = useState("")
  const [isError, setIsError] = useState(false)
  const [pending, start] = useTransition()
  function run(action: () => Promise<MaxActionResult>, progress: string) {
    setMessage(progress)
    setIsError(false)
    start(async () => {
      try {
        const result = await action()
        setMessage(result.message)
        setIsError(!result.ok)
      } catch {
        setMessage("Операция не выполнена. Проверьте токен, доступ к MAX и права бота в группе.")
        setIsError(true)
      }
    })
  }
  return <section className="space-y-4 rounded-3xl border border-border bg-card p-5 text-card-foreground sm:p-7">
    <h2 className="font-display text-2xl">MAX</h2>
    <label className="block text-sm">Токен бота
      <Input type="password" autoComplete="new-password" value={token} onChange={event => setToken(event.target.value)} placeholder={botId ? "Токен сохранён" : "Введите токен"} />
    </label>
    <div className="space-y-3 rounded-2xl bg-secondary/40 p-4">
      <h3 className="font-semibold">Проверка MAX</h3>
      <label className="block text-sm">Группа для тестового заказа
        <select value={target?.id ?? ""} onChange={event => setTestId(event.target.value)} disabled={pending || !available.length}
          className="mt-1 block h-10 w-full rounded-xl border border-input bg-background px-3 text-foreground">
          <option value="">{available.length ? "Выберите группу" : "Нет доступных групп"}</option>
          {available.map(group => <option key={group.id} value={group.id}>{group.title} · {group.chatId}</option>)}
        </select>
      </label>
      <div className="flex flex-wrap gap-2">
        <Button type="button" disabled={pending || (!token.trim() && !botId)} variant="outline" onClick={() => run(async () => {
          const result = await connectMax(token)
          if (result.ok) setToken("")
          return result
        }, "Проверяем подключение…")}>Проверить подключение</Button>
        <Button type="button" disabled={pending || !botId || !target || Boolean(token.trim())} onClick={() => {
          if (target) run(() => testMaxGroup(target.id), "Отправляем тест…")
        }}>Тестовый заказ</Button>
      </div>
      <p className="text-sm text-muted-foreground">{!botId || token.trim() ? "Введите токен и нажмите «Проверить подключение»." : !available.length ? "Привяжите группу ниже, чтобы отправить в неё тестовый заказ." : "Тест отправляется только в указанную группу. Галочки для реальных заказов можно оставить снятыми."}</p>
      {message && <p role={isError ? "alert" : "status"} className={`text-sm font-medium ${isError ? "text-destructive" : ""}`}>{message}</p>}
    </div>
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
        run(async () => { const result = await linkMaxChat(chatId); if (result.ok) setChatId(""); return result }, "Проверяем группу…")
      }}>
        <label className="text-sm">ID группы<Input value={chatId} onChange={event => setChatId(event.target.value)} placeholder="-123456789" required pattern="-?[0-9]{1,20}" /></label>
        <Button type="submit" variant="outline" disabled={pending || !chatId.trim()}>Добавить по ID</Button>
      </form>
      {webhookAvailable && <Button variant="outline" disabled={pending} onClick={() => run(subscribeMaxEvents, "Подключаем webhook…")}>Получать события постоянно</Button>}
    </div>}
  </section>
}
