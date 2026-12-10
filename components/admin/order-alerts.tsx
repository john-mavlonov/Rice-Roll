"use client"

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { acceptOrder } from "@/app/admin/order-alert-actions"
import { makeOrderChime } from "./order-alert-sound"

type AlertOrder = { id: string; orderNumber: string }
const Alerts = createContext<{ orders: AlertOrder[]; accept: (id: string) => Promise<void> } | null>(null)
const preference = "rice-roll.order-sound.since"

export function OrderAlerts({ children, visibleIds }: { children: ReactNode; visibleIds: string[] }) {
  const router = useRouter()
  const [enabled, setEnabled] = useState(false)
  const [ready, setReady] = useState(false)
  const [connected, setConnected] = useState(false)
  const [error, setError] = useState("")
  const [orders, setOrders] = useState<AlertOrder[]>([])
  const audio = useRef<AudioContext | null>(null)
  const chime = useRef<AudioBuffer | null>(null)
  const source = useRef<AudioBufferSourceNode | null>(null)
  const heard = useRef(new Set<string>())
  const deadlines = useRef(new Map<string, number>())
  const since = useRef("")
  const latest = useRef<AlertOrder[]>([])

  const stop = useCallback(() => {
    if (source.current) {
      source.current.stop()
      source.current.disconnect()
      source.current = null
    }
  }, [])

  const play = useCallback((list: AlertOrder[]) => {
    const ctx = audio.current
    if (!ctx || ctx.state !== "running" || !chime.current) return
    const now = ctx.currentTime
    const pending = new Set(list.map(order => order.id))
    for (const id of heard.current) if (!pending.has(id)) heard.current.delete(id)
    for (const [id, end] of deadlines.current) if (!pending.has(id) || end <= now) deadlines.current.delete(id)
    for (const { id } of list) {
      if (heard.current.has(id)) continue
      heard.current.add(id)
      deadlines.current.set(id, now + 10)
    }
    const end = Math.max(now, ...deadlines.current.values())
    if (end <= now) { stop(); return }
    if (!source.current) {
      const node = ctx.createBufferSource()
      node.buffer = chime.current
      node.loop = true
      node.connect(ctx.destination)
      node.onended = () => { if (source.current === node) source.current = null; node.disconnect() }
      node.start()
      source.current = node
    }
    source.current.stop(end)
  }, [stop])

  const prepareAudio = useCallback(() => {
    const ctx = audio.current ?? new AudioContext()
    audio.current = ctx
    chime.current ??= makeOrderChime(ctx)
    ctx.onstatechange = () => {
      setReady(ctx.state === "running")
      if (ctx.state === "running") play(latest.current)
    }
    setReady(ctx.state === "running")
    return ctx
  }, [play])

  useEffect(() => {
    since.current = localStorage.getItem(preference) || ""
    setEnabled(Boolean(since.current))
    const sync = (event: StorageEvent) => {
      if (event.key !== preference) return
      since.current = event.newValue || ""
      setEnabled(Boolean(event.newValue))
    }
    window.addEventListener("storage", sync)
    return () => { window.removeEventListener("storage", sync); void audio.current?.close(); audio.current = null }
  }, [])

  useEffect(() => {
    if (!enabled) {
      stop()
      heard.current.clear()
      deadlines.current.clear()
      latest.current = []
      setOrders([])
      return
    }
    // Chrome may already allow this origin to play after navigation or a reload.
    // If autoplay is blocked, the explicit unlock button remains available.
    try { void prepareAudio().resume().catch(() => setReady(false)) } catch { setReady(false) }
    let stream: EventSource
    function connect() {
      stream?.close()
      const cursor = since.current
      stream = new EventSource("/api/admin/order-alerts" + (cursor && cursor !== "on" ? "?since=" + encodeURIComponent(cursor) : ""))
      stream.onmessage = event => {
        const data = JSON.parse(event.data) as { since: number; orders: AlertOrder[] }
        since.current = String(data.since)
        if (localStorage.getItem(preference) !== since.current) localStorage.setItem(preference, since.current)
        setConnected(true)
        const known = new Set(latest.current.map(order => order.id))
        if (navigator.onLine && data.orders.some(order => !known.has(order.id))) router.refresh()
        latest.current = data.orders
        setOrders(data.orders)
        play(data.orders)
      }
      stream.onerror = () => setConnected(false)
    }
    const restore = () => { if (document.visibilityState === "visible") connect() }
    connect()
    const offline = () => { stream.close(); setConnected(false) }
    document.addEventListener("resume", connect)
    window.addEventListener("offline", offline)
    window.addEventListener("online", connect)
    window.addEventListener("pageshow", restore)
    document.addEventListener("visibilitychange", restore)
    return () => {
      stream.close()
      setConnected(false)
      document.removeEventListener("resume", connect)
      window.removeEventListener("offline", offline)
      window.removeEventListener("online", connect)
      window.removeEventListener("pageshow", restore)
      document.removeEventListener("visibilitychange", restore)
    }
  }, [enabled, router, play, stop, prepareAudio])

  async function enable() {
    try {
      const ctx = prepareAudio()
      await ctx.resume()
      setReady(ctx.state === "running")
      if (!since.current) {
        since.current = "on"
        localStorage.setItem(preference, "on")
      }
      setEnabled(true)
      setError("")
      play(latest.current)
    } catch { setError("Звук недоступен. Проверьте разрешение на звук в настройках сайта.") }
  }

  function disable() {
    stop()
    since.current = ""
    localStorage.removeItem(preference)
    setEnabled(false)
  }

  async function accept(id: string) {
    try {
      await acceptOrder(id)
      latest.current = latest.current.filter(order => order.id !== id)
      setOrders(latest.current)
      play(latest.current)
      setError("")
    } catch { setError("Не удалось принять заказ. Проверьте соединение и попробуйте ещё раз.") }
  }

  return <Alerts.Provider value={{ orders: enabled ? orders : [], accept }}>
    <section className="mb-5 space-y-2 rounded-2xl border border-border bg-card p-4 text-card-foreground">
      <div className="flex flex-wrap items-center gap-3">
        <Button type="button" variant={enabled ? "secondary" : "outline"} onClick={enabled ? disable : enable}>
          {enabled ? "Выключить звук заказов" : "Включить звук заказов"}
        </Button>
        {enabled && !ready && <Button type="button" onClick={enable}>Разрешить звук в браузере</Button>}
        <span role="status" className="text-sm text-muted-foreground">{!enabled ? "Звук выключен" : !connected ? "Ожидаем соединения с сервером" : ready ? "Звук включён · ожидаем заказы" : "Для звука требуется нажатие"}</span>
      </div>
      {enabled && orders.filter(order => !visibleIds.includes(order.id)).map(order =>
        <div key={order.id} className="flex items-center gap-3 text-sm">Заказ {order.orderNumber}<AcceptOrderButton id={order.id} /></div>)}
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    </section>
    {children}
  </Alerts.Provider>
}

export function AcceptOrderButton({ id }: { id: string }) {
  const ctx = useContext(Alerts)
  const [pending, setPending] = useState(false)
  if (!ctx?.orders.some(order => order.id === id)) return null
  return <Button type="button" size="sm" disabled={pending} onClick={async event => {
    event.preventDefault()
    event.stopPropagation()
    setPending(true)
    try { await ctx.accept(id) } finally { setPending(false) }
  }}>Принять</Button>
}
